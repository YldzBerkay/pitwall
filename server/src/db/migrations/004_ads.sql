-- Why an ad did not come, and an ad a player found unfit.
alter table ad_views add column fault text;
alter table ad_views add column reported_at timestamptz;
