-- Unique ranks on the leaderboard: ties go to the earlier entry.
create or replace view public.pqn_campaign_board with (security_invoker = true) as
select
  e.campaign_id, e.collection_id, e.new_holders, e.volume_sol, e.joined_at,
  (e.new_holders * 10 + round(e.volume_sol * 20))::int as score,
  row_number() over (partition by e.campaign_id order by (e.new_holders * 10 + round(e.volume_sol * 20)) desc, e.joined_at asc, c.created_at asc)::int as rank,
  c.slug, c.name, c.art_style, c.art_seed, c.art_palette, c.cover_url, c.is_demo
from public.pqn_campaign_entries e
join public.pqn_collections c on c.id = e.collection_id
where c.review_status = 'listed';
grant select on public.pqn_campaign_board to anon, authenticated, service_role;
