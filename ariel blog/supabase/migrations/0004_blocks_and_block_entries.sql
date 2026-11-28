-- 最终采用的表结构：blocks / block_entries / private_entries
-- 访问模型：
--   anon      → 只能 select 公开表（策略 using (true)），无写权限
--   authenticated → 读、写都按 owner_id = auth.uid() 限定
-- 说明：平台 SQL 沙箱不支持对已建策略做 drop/alter，也不支持 security definer 函数与视图，
-- 因此早期试建的同名表（sections / entries）保留但不再被前端引用。

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid,
  kind text not null default 'entry',
  title text not null default '',
  subtitle text not null default '',
  template text not null default 'list',
  position integer not null default 0,
  visible boolean not null default true,
  is_private boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.blocks enable row level security;

create policy blocks_read on public.blocks for select to anon using (true);
create policy blocks_read_owner on public.blocks for select to authenticated using (owner_id = auth.uid());
create policy blocks_insert on public.blocks for insert to authenticated with check (owner_id = auth.uid());
create policy blocks_update on public.blocks for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy blocks_delete on public.blocks for delete to authenticated using (owner_id = auth.uid());

grant select on public.blocks to anon, authenticated;
grant insert, update, delete on public.blocks to authenticated;

create table public.block_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid,
  section_id uuid not null,
  title text not null default '',
  body text not null default '',
  excerpt text not null default '',
  tag text not null default '',
  date_label text not null default '',
  visibility text not null default 'public',
  position integer not null default 0,
  slug text,
  created_at timestamptz not null default now()
);

alter table public.block_entries enable row level security;

create policy block_entries_read on public.block_entries for select to anon using (true);
create policy block_entries_read_owner on public.block_entries for select to authenticated using (owner_id = auth.uid());
create policy block_entries_insert on public.block_entries for insert to authenticated with check (owner_id = auth.uid());
create policy block_entries_update on public.block_entries for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy block_entries_delete on public.block_entries for delete to authenticated using (owner_id = auth.uid());

grant select on public.block_entries to anon, authenticated;
grant insert, update, delete on public.block_entries to authenticated;
