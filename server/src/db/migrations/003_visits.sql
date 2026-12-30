-- Kim hangi ligde oynadı: hesap silinince adı eski liglerin tablolarından da çıkarılır.
create table league_visits (
  user_id    uuid not null references users(id) on delete cascade,
  league_id  uuid not null references leagues(id) on delete cascade,
  primary key (user_id, league_id)
);
insert into league_visits (user_id, league_id) select user_id, league_id from league_members on conflict do nothing;
