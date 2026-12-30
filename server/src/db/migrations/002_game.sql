-- 002_game.sql: ligler, cüzdan defteri, reklamlar, kariyer.
-- Bir lig tek belgedir (shared/src/types.ts → League). Buradaki öteki sütunlar
-- yalnız aramak ve sıralamak içindir; doğrusu hep `state` içindedir.

alter table users add column if not exists avatar jsonb;
alter table users add column if not exists slots integer not null default 2;
alter table users add column if not exists starter_until timestamptz;

create table leagues (
  id          uuid        primary key default gen_random_uuid(),
  code        text        not null unique,
  name        text        not null,
  is_private  boolean     not null,
  owner_id    uuid        references users(id) on delete set null,
  -- Yarışın başladığı an, UTC gününün dakikası olarak: aynı akşamı yaşayanlar eşleşsin diye.
  race_utc    integer     not null,
  phase       text        not null default 'racing' check (phase in ('racing','break','closed')),
  season      integer     not null default 1,
  round       integer     not null default 1,
  rounds      integer     not null,
  taken       text[]      not null default '{}',
  humans      integer     not null default 0,
  -- Saatin bu ligde yapacağı bir sonraki işin anı; süpürücü buna bakar.
  due_at      timestamptz not null,
  version     integer     not null default 0,
  state       jsonb       not null,
  created_at  timestamptz not null default now()
);
create index leagues_due_idx on leagues (due_at) where phase <> 'closed';
create index leagues_open_idx on leagues (humans desc, round) where phase = 'racing' and not is_private;

create table league_members (
  league_id  uuid        not null references leagues(id) on delete cascade,
  user_id    uuid        not null references users(id) on delete cascade,
  team       text        not null,
  joined_at  timestamptz not null default now(),
  primary key (league_id, user_id),
  unique (league_id, team)
);
create index league_members_user_idx on league_members (user_id);

-- Jetonun her hareketi. (reason, ref) eşsiz olduğu için aynı fiş, aynı reklam,
-- aynı lig ödülü iki kez yazılamaz; bakiyeyi yalnız bu defterle birlikte değiştir.
create table wallet_ledger (
  id          bigserial   primary key,
  user_id     uuid        not null references users(id) on delete cascade,
  amount      integer     not null check (amount <> 0),
  reason      text        not null,
  ref         text        not null,
  created_at  timestamptz not null default now(),
  unique (reason, ref)
);
create index wallet_ledger_user_idx on wallet_ledger (user_id, created_at desc);

create table ad_views (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references users(id) on delete cascade,
  placement   text        not null check (placement in ('skip','race','jeton','league')),
  league_id   uuid        references leagues(id) on delete cascade,
  job         text,
  tx          text        unique,
  created_at  timestamptz not null default now(),
  done_at     timestamptz,
  used_at     timestamptz
);
create index ad_views_user_idx on ad_views (user_id, created_at desc);

create table careers (
  user_id   uuid    primary key references users(id) on delete cascade,
  races     integer not null default 0,
  wins      integer not null default 0,
  podiums   integer not null default 0,
  poles     integer not null default 0,
  fastest   integer not null default 0,
  points    integer not null default 0,
  targets   integer not null default 0,
  seasons   integer not null default 0,
  titles    integer not null default 0,
  streak    integer not null default 0,
  streak_day date,
  best_streak integer not null default 0,
  -- Kupa dolabı: biten her sezon.
  cabinet   jsonb   not null default '[]'
);
