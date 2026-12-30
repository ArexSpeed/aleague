-- Live matches: kickoff schedule and the owner's lineup orders.
-- Run once in Supabase > SQL Editor. Only the aleague schema is touched.

create table if not exists aleague.speedway_schedule (
  season_id    text        not null,
  fixture_id   text        not null,
  mode         text        not null default 'manual' check (mode in ('manual', 'auto')),
  starts_at    timestamptz,
  next_heat_at timestamptz,
  finished_at  timestamptz,
  coach_home   boolean     not null default true,
  coach_away   boolean     not null default true,
  primary key (season_id, fixture_id),
  check (mode <> 'auto' or starts_at is not null)
);

-- The cron asks "is any match waiting for a heat?" every few seconds.
create index if not exists speedway_schedule_due
  on aleague.speedway_schedule (next_heat_at)
  where mode = 'auto' and finished_at is null;

create table if not exists aleague.speedway_match_orders (
  season_id  text        not null,
  fixture_id text        not null,
  type       text        not null check (type in ('squad', 'substitution')),
  side       text        not null default '' check (side in ('', 'home', 'away')),
  heat       int         not null default 0, -- 0 = squad change before heat 1
  position   int         not null,           -- squad slot, or gate of the heat
  rider_id   text        not null,
  sub_kind   text        check (sub_kind in ('normal', 'tactic')),
  status     text        not null default 'pending' check (status in ('pending', 'applied', 'rejected')),
  reason     text,
  updated_at timestamptz not null default now(),
  primary key (season_id, fixture_id, type, side, heat, position)
);

-- Server only: RLS without policies keeps anon and signed-in users out, service_role bypasses it.
alter table aleague.speedway_schedule enable row level security;
alter table aleague.speedway_match_orders enable row level security;
grant select, insert, update, delete on aleague.speedway_schedule to service_role;
grant select, insert, update, delete on aleague.speedway_match_orders to service_role;