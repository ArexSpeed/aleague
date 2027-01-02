-- Rider transfers (Teams > Transfers). A rider can change clubs once per season.
-- Run once in Supabase > SQL Editor, BEFORE deploying the code. Only the aleague schema is touched.

create table if not exists aleague.speedway_transfers (
  season_id  text        not null,
  rider_id   text        not null,
  from_club  text        not null default '', -- '' = free agent
  to_club    text        not null default '', -- '' = free agent
  created_at timestamptz not null default now(),
  primary key (season_id, rider_id),
  check (from_club <> to_club)
);

-- Server only: RLS without policies keeps anon and signed-in users out, service_role bypasses it.
alter table aleague.speedway_transfers enable row level security;
grant select, insert, update, delete on aleague.speedway_transfers to service_role;
