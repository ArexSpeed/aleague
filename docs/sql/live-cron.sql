-- Supabase Cron for live matches. Run once in Supabase > SQL Editor, AFTER the app is deployed.
-- The project is shared: everything here is in the aleague schema or named aleague-*.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 1. Replace both values before running. The secret = CRON_SECRET on Vercel.
select vault.create_secret('https://YOUR-APP.vercel.app/api/cron/tick', 'aleague_tick_url');
select vault.create_secret('PASTE_CRON_SECRET', 'aleague_cron_secret');

-- 2. Log of the calls and their answers.
create table if not exists aleague.speedway_tick_log (
  id          bigint generated always as identity primary key,
  request_id  bigint      not null,
  created_at  timestamptz not null default now(),
  status_code int,
  response    text,
  error       text
);
alter table aleague.speedway_tick_log enable row level security;
grant select on aleague.speedway_tick_log to service_role;

-- 3. Calls the app only when a heat is due.
create or replace function aleague.speedway_tick() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_url    text;
  v_secret text;
  v_id     bigint;
begin
  -- pg_net only queues a request: the answers of the earlier ones are copied here.
  update aleague.speedway_tick_log l
     set status_code = r.status_code, response = left(r.content, 1000), error = r.error_msg
    from net._http_response r
   where r.id = l.request_id and l.status_code is null and l.error is null;

  if not exists (
    select 1 from aleague.speedway_schedule
     where mode = 'auto' and finished_at is null
       and next_heat_at <= now() and starts_at <= now()
  ) then
    return;
  end if;

  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'aleague_tick_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'aleague_cron_secret';

  select net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  ) into v_id;

  insert into aleague.speedway_tick_log (request_id) values (v_id);
end;
$$;
revoke all on function aleague.speedway_tick() from public;

-- 4. Jobs.
select cron.schedule('aleague-tick', '10 seconds', 'select aleague.speedway_tick()');
select cron.schedule('aleague-tick-cleanup', '15 3 * * *', $$
  delete from aleague.speedway_tick_log where created_at < now() - interval '2 days';
  delete from cron.job_run_details
   where end_time < now() - interval '1 day'
     and jobid in (select jobid from cron.job where jobname like 'aleague-%');
$$);

-- Check:  select * from aleague.speedway_tick_log order by id desc limit 20;
-- Stop:   select cron.unschedule('aleague-tick');
