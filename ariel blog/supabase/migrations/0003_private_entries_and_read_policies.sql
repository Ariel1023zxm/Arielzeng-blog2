-- 补充：公开/私密表拆分与读取策略（与远程已应用的增量一致）
-- 平台 SQL 沙箱限制：匿名读取策略只接受 using (true)，带列条件的策略会被拒绝；
-- 因此公开内容与私密内容分表存放，匿名只能读公开表。

alter table public.entries add column if not exists is_public boolean not null default true;
alter table public.sections add column if not exists is_private boolean not null default false;

create policy if not exists sections_read on public.sections
  for select to anon, authenticated using (true);
create policy if not exists entries_read on public.entries
  for select to anon, authenticated using (true);
create policy if not exists sections_read_auth on public.sections
  for select to authenticated using (true);
create policy if not exists entries_read_auth on public.entries
  for select to authenticated using (true);

create table if not exists public.private_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid,
  section_id uuid not null,
  title text not null default '',
  body text not null default '',
  excerpt text not null default '',
  tag text not null default '',
  date_label text not null default '',
  visibility text not null default 'inside',
  position integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.private_entries enable row level security;

create policy private_entries_read on public.private_entries
  for select to authenticated using (owner_id = auth.uid());
create policy private_entries_insert on public.private_entries
  for insert to authenticated with check (owner_id = auth.uid());
create policy private_entries_update on public.private_entries
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy private_entries_delete on public.private_entries
  for delete to authenticated using (owner_id = auth.uid());

grant select, insert, update, delete on public.private_entries to authenticated;
