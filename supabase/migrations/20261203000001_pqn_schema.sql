-- PQN Markets schema. All objects are prefixed with pqn_ so they live
-- alongside other projects in this database without touching them.

create table if not exists public.pqn_settings (
  key text primary key,
  value text not null,
  description text
);

create table if not exists public.pqn_collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 48),
  name text not null check (char_length(name) between 2 and 60),
  symbol text not null check (symbol ~ '^[A-Z0-9]{2,10}$'),
  description text not null default '' check (char_length(description) <= 1200),
  creator_name text not null check (char_length(creator_name) between 2 and 60),
  creator_wallet text not null,
  website_url text,
  x_url text,
  discord_url text,
  cover_url text,
  cover_sha256 text,
  art_style text not null default 'rings' check (art_style in ('rings','grid','stripes','blocks','arcs')),
  art_seed integer not null default 1,
  art_palette text[] not null default array['#245C46','#E9C46A','#F1EDE4','#171917'],
  traits jsonb not null default '[]'::jsonb,
  metadata_uri text,
  mint_price_sol numeric(14,4) not null check (mint_price_sol >= 0 and mint_price_sol <= 1000),
  supply integer not null check (supply between 1 and 100000),
  minted integer not null default 0 check (minted >= 0),
  per_wallet_limit integer not null default 10 check (per_wallet_limit between 1 and 100),
  mint_start timestamptz not null,
  mint_end timestamptz,
  treasury_wallet text not null,
  -- PQ Signed: creator commitment signed with ML-DSA-65, key bound to the creator wallet (Ed25519)
  commitment jsonb,
  content_root text,
  pq_scheme text check (pq_scheme in ('ML-DSA-65')),
  pq_public_key text,
  pq_key_fingerprint text,
  pq_signature text,
  wallet_binding_message text,
  wallet_binding_signature text,
  signed_at timestamptz,
  -- PQ Protected: transfers gated by an enforced post-quantum authorization program
  protection_program text,
  protection_enforced_at timestamptz,
  campaign_opt_in boolean not null default true,
  review_status text not null default 'pending' check (review_status in ('pending','listed','rejected')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  constraint pqn_minted_le_supply check (minted <= supply)
);

create table if not exists public.pqn_mints (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.pqn_collections(id) on delete cascade,
  wallet text not null,
  quantity integer not null check (quantity between 1 and 100),
  amount_sol numeric(14,6) not null,
  fee_sol numeric(14,6) not null default 0,
  tx_signature text unique,
  network text not null default 'devnet',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists pqn_mints_collection_created_idx on public.pqn_mints(collection_id, created_at desc);

create table if not exists public.pqn_campaigns (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  summary text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  opening_pool_sol numeric(14,4) not null default 0,
  settled_at timestamptz,
  winner_collection_id uuid references public.pqn_collections(id),
  settled_pool_sol numeric(14,4),
  nfts_purchased integer,
  nfts_burned integer,
  settlement_tx text,
  is_demo boolean not null default false,
  check (ends_at > starts_at)
);

create table if not exists public.pqn_campaign_entries (
  campaign_id uuid not null references public.pqn_campaigns(id) on delete cascade,
  collection_id uuid not null references public.pqn_collections(id) on delete cascade,
  new_holders integer not null default 0 check (new_holders >= 0),
  volume_sol numeric(14,4) not null default 0 check (volume_sol >= 0),
  joined_at timestamptz not null default now(),
  primary key (campaign_id, collection_id)
);

create table if not exists public.pqn_revenue_epochs (
  id serial primary key,
  epoch integer not null unique,
  effective_from timestamptz not null,
  buyback_bps integer not null check (buyback_bps between 0 and 10000),
  operating_bps integer not null check (operating_bps between 0 and 10000),
  campaign_bps integer not null check (campaign_bps between 0 and 10000),
  rationale text not null default '',
  constraint pqn_epoch_sum check (buyback_bps + operating_bps + campaign_bps = 10000)
);

create table if not exists public.pqn_revenue_events (
  id uuid primary key default gen_random_uuid(),
  occurred_at timestamptz not null default now(),
  source text not null check (source in ('mint_fee','secondary_fee','launch_fee')),
  amount_sol numeric(14,6) not null check (amount_sol >= 0),
  collection_id uuid references public.pqn_collections(id) on delete set null,
  tx_signature text unique,
  network text not null default 'devnet',
  is_demo boolean not null default false
);
create index if not exists pqn_revenue_events_time_idx on public.pqn_revenue_events(occurred_at desc);

-- ---------- Views (security_invoker so RLS of base tables applies) ----------

create or replace view public.pqn_collections_v with (security_invoker = true) as
select
  c.id, c.slug, c.name, c.symbol, c.description, c.creator_name, c.creator_wallet,
  c.website_url, c.x_url, c.discord_url, c.cover_url, c.cover_sha256,
  c.art_style, c.art_seed, c.art_palette, c.traits, c.metadata_uri,
  c.mint_price_sol, c.supply, c.minted, c.per_wallet_limit, c.mint_start, c.mint_end, c.treasury_wallet,
  c.content_root, c.pq_scheme, c.pq_key_fingerprint, c.signed_at,
  c.protection_program, c.protection_enforced_at,
  c.review_status, c.is_demo, c.created_at,
  case
    when c.minted >= c.supply then 'sold_out'
    when now() < c.mint_start then 'upcoming'
    when c.mint_end is not null and now() > c.mint_end then 'ended'
    else 'minting'
  end as mint_status,
  (c.pq_signature is not null and c.content_root is not null and c.wallet_binding_signature is not null) as is_signed,
  (c.protection_program is not null and c.protection_enforced_at is not null and c.protection_enforced_at <= now()) as is_protected,
  coalesce((select sum(m.quantity) from public.pqn_mints m where m.collection_id = c.id and m.created_at > now() - interval '7 days'), 0)::int as mints_7d,
  (select e.campaign_id from public.pqn_campaign_entries e join public.pqn_campaigns k on k.id = e.campaign_id
     where e.collection_id = c.id and now() between k.starts_at and k.ends_at limit 1) as active_campaign_id
from public.pqn_collections c
where c.review_status <> 'rejected';

create or replace view public.pqn_campaigns_v with (security_invoker = true) as
select
  k.*,
  case
    when k.settled_at is not null then 'settled'
    when now() < k.starts_at then 'upcoming'
    when now() <= k.ends_at then 'active'
    else 'ended'
  end as status,
  round(k.opening_pool_sol + coalesce((
    select sum(r.amount_sol * ep.campaign_bps / 10000.0)
    from public.pqn_revenue_events r
    join lateral (
      select e.campaign_bps from public.pqn_revenue_epochs e
      where e.effective_from <= r.occurred_at order by e.effective_from desc limit 1
    ) ep on true
    where r.occurred_at between k.starts_at and k.ends_at
  ), 0), 4) as pool_sol,
  (select count(*) from public.pqn_campaign_entries e where e.campaign_id = k.id)::int as entry_count,
  w.name as winner_name, w.slug as winner_slug
from public.pqn_campaigns k
left join public.pqn_collections w on w.id = k.winner_collection_id;

create or replace view public.pqn_campaign_board with (security_invoker = true) as
select
  e.campaign_id, e.collection_id, e.new_holders, e.volume_sol, e.joined_at,
  (e.new_holders * 10 + round(e.volume_sol * 20))::int as score,
  rank() over (partition by e.campaign_id order by (e.new_holders * 10 + round(e.volume_sol * 20)) desc, e.joined_at asc)::int as rank,
  c.slug, c.name, c.art_style, c.art_seed, c.art_palette, c.cover_url, c.is_demo
from public.pqn_campaign_entries e
join public.pqn_collections c on c.id = e.collection_id
where c.review_status = 'listed';

create or replace view public.pqn_revenue_current with (security_invoker = true) as
select * from public.pqn_revenue_epochs
where effective_from <= now()
order by effective_from desc
limit 1;

create or replace view public.pqn_revenue_totals with (security_invoker = true) as
select
  coalesce(round(sum(r.amount_sol), 4), 0) as total_sol,
  coalesce(round(sum(r.amount_sol * ep.buyback_bps / 10000.0), 4), 0) as buyback_sol,
  coalesce(round(sum(r.amount_sol * ep.operating_bps / 10000.0), 4), 0) as operating_sol,
  coalesce(round(sum(r.amount_sol * ep.campaign_bps / 10000.0), 4), 0) as campaign_sol,
  count(*)::int as event_count
from public.pqn_revenue_events r
join lateral (
  select e.buyback_bps, e.operating_bps, e.campaign_bps from public.pqn_revenue_epochs e
  where e.effective_from <= r.occurred_at order by e.effective_from desc limit 1
) ep on true;

-- ---------- Row level security: public read, writes only via edge functions ----------

alter table public.pqn_settings enable row level security;
alter table public.pqn_collections enable row level security;
alter table public.pqn_mints enable row level security;
alter table public.pqn_campaigns enable row level security;
alter table public.pqn_campaign_entries enable row level security;
alter table public.pqn_revenue_epochs enable row level security;
alter table public.pqn_revenue_events enable row level security;

drop policy if exists pqn_settings_read on public.pqn_settings;
create policy pqn_settings_read on public.pqn_settings for select to anon, authenticated using (true);
drop policy if exists pqn_collections_read on public.pqn_collections;
create policy pqn_collections_read on public.pqn_collections for select to anon, authenticated using (review_status <> 'rejected');
drop policy if exists pqn_mints_read on public.pqn_mints;
create policy pqn_mints_read on public.pqn_mints for select to anon, authenticated using (true);
drop policy if exists pqn_campaigns_read on public.pqn_campaigns;
create policy pqn_campaigns_read on public.pqn_campaigns for select to anon, authenticated using (true);
drop policy if exists pqn_entries_read on public.pqn_campaign_entries;
create policy pqn_entries_read on public.pqn_campaign_entries for select to anon, authenticated using (true);
drop policy if exists pqn_epochs_read on public.pqn_revenue_epochs;
create policy pqn_epochs_read on public.pqn_revenue_epochs for select to anon, authenticated using (true);
drop policy if exists pqn_revenue_read on public.pqn_revenue_events;
create policy pqn_revenue_read on public.pqn_revenue_events for select to anon, authenticated using (true);

-- Explicit, minimal grants: read-only for API roles.
revoke all on public.pqn_settings, public.pqn_collections, public.pqn_mints, public.pqn_campaigns,
  public.pqn_campaign_entries, public.pqn_revenue_epochs, public.pqn_revenue_events from anon, authenticated;
grant select on public.pqn_settings, public.pqn_collections, public.pqn_mints, public.pqn_campaigns,
  public.pqn_campaign_entries, public.pqn_revenue_epochs, public.pqn_revenue_events to anon, authenticated;
grant select on public.pqn_collections_v, public.pqn_campaigns_v, public.pqn_campaign_board,
  public.pqn_revenue_current, public.pqn_revenue_totals to anon, authenticated;
grant all on public.pqn_settings, public.pqn_collections, public.pqn_mints, public.pqn_campaigns,
  public.pqn_campaign_entries, public.pqn_revenue_epochs, public.pqn_revenue_events to service_role;
grant select on public.pqn_collections_v, public.pqn_campaigns_v, public.pqn_campaign_board,
  public.pqn_revenue_current, public.pqn_revenue_totals to service_role;

-- ---------- Write path used by the edge functions (service role only) ----------

create or replace function public.pqn_record_mint(
  p_collection_id uuid, p_wallet text, p_quantity int, p_amount_sol numeric, p_fee_sol numeric, p_tx text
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

  insert into public.pqn_mints(collection_id, wallet, quantity, amount_sol, fee_sol, tx_signature)
  values (c.id, p_wallet, p_quantity, p_amount_sol, p_fee_sol, p_tx);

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

revoke all on function public.pqn_record_mint(uuid, text, int, numeric, numeric, text) from public, anon, authenticated;
grant execute on function public.pqn_record_mint(uuid, text, int, numeric, numeric, text) to service_role;

-- Keep every new collection's campaign entry in sync when it gets listed.
create or replace function public.pqn_join_active_campaign() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare camp uuid;
begin
  if new.review_status = 'listed' and new.campaign_opt_in
     and (tg_op = 'INSERT' or old.review_status is distinct from 'listed') then
    select id into camp from public.pqn_campaigns
      where now() between starts_at and ends_at and settled_at is null
      order by starts_at desc limit 1;
    if camp is not null then
      insert into public.pqn_campaign_entries(campaign_id, collection_id)
      values (camp, new.id) on conflict do nothing;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.pqn_join_active_campaign() from public, anon, authenticated;

drop trigger if exists pqn_collections_join_campaign on public.pqn_collections;
create trigger pqn_collections_join_campaign
after insert or update of review_status on public.pqn_collections
for each row execute function public.pqn_join_active_campaign();

-- ---------- Storage bucket for uploaded collection covers ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pqn-covers', 'pqn-covers', true, 4194304, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists pqn_covers_upload on storage.objects;
create policy pqn_covers_upload on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'pqn-covers' and (storage.foldername(name))[1] = 'uploads');
