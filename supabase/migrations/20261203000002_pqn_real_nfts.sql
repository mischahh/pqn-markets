-- Real Metaplex Core NFTs on mint: store the asset addresses created by each mint.
alter table public.pqn_mints add column if not exists assets text[] not null default '{}';

drop function if exists public.pqn_record_mint(uuid, text, int, numeric, numeric, text);
create or replace function public.pqn_record_mint(
  p_collection_id uuid, p_wallet text, p_quantity int, p_amount_sol numeric, p_fee_sol numeric, p_tx text, p_assets text[] default '{}'
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.pqn_collections%rowtype;
  first_mint boolean;
  camp uuid;
begin
  select * into c from public.pqn_collections where id = p_collection_id for update;
  if not found then raise exception 'collection_not_found'; end if;
  if c.minted + p_quantity > c.supply then raise exception 'exceeds_supply'; end if;
  if exists (select 1 from public.pqn_mints where tx_signature = p_tx) then raise exception 'duplicate_tx'; end if;

  first_mint := not exists (select 1 from public.pqn_mints where collection_id = c.id and wallet = p_wallet);

  insert into public.pqn_mints(collection_id, wallet, quantity, amount_sol, fee_sol, tx_signature, assets)
  values (c.id, p_wallet, p_quantity, p_amount_sol, p_fee_sol, p_tx, coalesce(p_assets, '{}'));

  update public.pqn_collections set minted = minted + p_quantity where id = c.id;

  if p_fee_sol > 0 then
    insert into public.pqn_revenue_events(source, amount_sol, collection_id, tx_signature)
    values ('mint_fee', p_fee_sol, c.id, p_tx);
  end if;

  select e.campaign_id into camp from public.pqn_campaign_entries e
    join public.pqn_campaigns k on k.id = e.campaign_id
    where e.collection_id = c.id and now() between k.starts_at and k.ends_at limit 1;
  if camp is not null then
    update public.pqn_campaign_entries
      set new_holders = new_holders + case when first_mint then 1 else 0 end,
          volume_sol = volume_sol + p_amount_sol
      where campaign_id = camp and collection_id = c.id;
  end if;

  return jsonb_build_object('minted', c.minted + p_quantity, 'supply', c.supply);
end;
$$;
revoke all on function public.pqn_record_mint(uuid, text, int, numeric, numeric, text, text[]) from public, anon, authenticated;
grant execute on function public.pqn_record_mint(uuid, text, int, numeric, numeric, text, text[]) to service_role;
