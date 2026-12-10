create table if not exists quotas(bucket text primary key,calls integer not null);
create table if not exists challenges(nonce text primary key, owner text not null,msg text not null,expires timestamptz not null);
create table if not exists sessions(id text primary key,owner text not null,expires timestamptz not null);
create index if not exists challenges_expires_idx on challenges(expires);
create index if not exists sessions_expires_idx on sessions(expires);
create table if not exists runs(id uuid primary key,owner text not null,request_key uuid not null,wrapped bytea not null,iv bytea not null,tag bytea not null,data bytea not null,created timestamptz default now(),unique(owner,request_key));
