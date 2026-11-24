-- Isolated synthetic data for the deployment probe; not the product schema.
create table public.probe_slots (
  id uuid primary key,
  title text not null,
  starts_at timestamptz not null,
  available boolean not null default true,
  updated_at timestamptz not null default now()
);
create table public.probe_reservations (
  request_id uuid primary key,
  slot_id uuid not null unique references public.probe_slots(id),
  created_at timestamptz not null default now()
);
alter table public.probe_slots enable row level security;
alter table public.probe_reservations enable row level security;
revoke all on public.probe_slots, public.probe_reservations from anon, authenticated;
grant select, insert, update on public.probe_slots, public.probe_reservations to service_role;

create function public.probe_reserve(p_slot_id uuid, p_request_id uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_slot public.probe_slots%rowtype;
  v_existing uuid;
begin
  -- Serialize retries with the same key, then competing requests for the slot.
  perform pg_advisory_xact_lock(hashtextextended(p_request_id::text, 0));
  select slot_id into v_existing from public.probe_reservations where request_id = p_request_id;
  if found then
    if v_existing <> p_slot_id then
      return jsonb_build_object('ok', false, 'reason', 'request_id_reused');
    end if;
    return jsonb_build_object('ok', true, 'requestId', p_request_id, 'slotId', p_slot_id, 'replayed', true);
  end if;
  select * into v_slot from public.probe_slots where id = p_slot_id for update;
  if not found or not v_slot.available or v_slot.starts_at <= now() then
    return jsonb_build_object('ok', false, 'reason', 'unavailable');
  end if;
  insert into public.probe_reservations(request_id, slot_id) values (p_request_id, p_slot_id);
  update public.probe_slots set available = false, updated_at = clock_timestamp() where id = p_slot_id;
  return jsonb_build_object('ok', true, 'requestId', p_request_id, 'slotId', p_slot_id, 'replayed', false);
end;
$$;

create function public.probe_set_available(p_slot_id uuid, p_available boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.probe_slots where id = p_slot_id for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if exists(select 1 from public.probe_reservations where slot_id = p_slot_id) then
    return jsonb_build_object('ok', false, 'reason', 'already_reserved');
  end if;
  update public.probe_slots set available = p_available, updated_at = clock_timestamp() where id = p_slot_id;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.probe_reserve(uuid, uuid) from public, anon, authenticated;
revoke all on function public.probe_set_available(uuid, boolean) from public, anon, authenticated;
grant execute on function public.probe_reserve(uuid, uuid), public.probe_set_available(uuid, boolean) to service_role;

insert into public.probe_slots(id, title, starts_at) values
('10000000-0000-4000-8000-000000000001', 'زمین تنیس آزمایشی', now() + interval '7 days'),
('10000000-0000-4000-8000-000000000002', 'زمین پدل آزمایشی', now() + interval '7 days 1 hour'),
('10000000-0000-4000-8000-000000000003', 'سانس آزمون رزرو همزمان', now() + interval '7 days 2 hours');
