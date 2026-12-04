CREATE OR REPLACE FUNCTION public.observe_match_records()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
declare
  spatial_id uuid;
  action_id uuid;
  action_side text;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.match_id::text, 0));
  if new.collector = 'action' and new.skill in ('saque', 'ataque') then
    select r.id into spatial_id
    from public.observe_records r
    where r.match_id = new.match_id and r.collector = 'spatial'
      and r.linked_action_id is null and r.set_number = new.set_number and r.skill = new.skill
    order by r.created_at, r.id limit 1 for update;
    if spatial_id is not null then
      update public.observe_records set linked_action_id = new.id, side = new.side where id = spatial_id;
    end if;
  elsif new.collector = 'spatial' and new.skill in ('saque', 'ataque') then
    select r.id, r.side into action_id, action_side
    from public.observe_records r
    where r.match_id = new.match_id and r.collector = 'action'
      and r.set_number = new.set_number and r.skill = new.skill
      and not exists (select 1 from public.observe_records s where s.linked_action_id = r.id)
    order by r.created_at, r.id limit 1 for update;
    if action_id is not null then
      update public.observe_records set linked_action_id = action_id, side = action_side where id = new.id;
    end if;
  end if;
  return new;
end;
$function$;
