create schema support;

revoke all on schema support from public, anon, authenticated;
alter default privileges in schema support revoke all on tables from public, anon, authenticated;
alter default privileges in schema support revoke all on sequences from public, anon, authenticated;

create table support.workspace_status (
  id boolean primary key default true check (id),
  label text not null,
  dataset text not null check (dataset = 'synthetic')
);

alter table support.workspace_status enable row level security;
revoke all on table support.workspace_status from public, anon, authenticated;

create policy "read synthetic workspace status"
on support.workspace_status
for select
to anon, authenticated
using (id and dataset = 'synthetic');

grant usage on schema support to anon, authenticated;
grant select on table support.workspace_status to anon, authenticated;
