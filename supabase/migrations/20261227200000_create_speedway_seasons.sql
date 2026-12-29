create table if not exists aleague.speedway_seasons (
  season_id text primary key,
  status text not null default 'active' check (status in ('active', 'closed')),
  files jsonb not null default '{}'::jsonb,
  history jsonb not null default '{}'::jsonb
);

insert into aleague.speedway_seasons (season_id, status)
values ('season-2', 'active')
on conflict (season_id) do nothing;

alter table aleague.speedway_seasons enable row level security;

revoke all on table aleague.speedway_seasons from anon, authenticated;
grant usage on schema aleague to service_role;
grant select, insert, update, delete on table aleague.speedway_seasons to service_role;
