-- 前端实际使用的表：content_blocks / content_entries（公开）+ private_entries（仅站长）
-- 访问模型：
--   anon          → select 公开表（策略 using (true)），无任何写权限
--   authenticated → 读、写均限定 user_id = auth.uid()
-- 历史说明：sections / entries / blocks / block_entries 为早期试建表，前端已不再引用。

create table public.content_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  kind text not null default 'entry',
  title text not null default '',
  subtitle text not null default '',
  template text not null default 'list',
  position integer not null default 0,
  visible boolean not null default true,
  is_private boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.content_blocks enable row level security;

create policy content_blocks_read on public.content_blocks for select to anon using (true);
create policy content_blocks_read_own on public.content_blocks for select to authenticated using (user_id = auth.uid());
create policy content_blocks_insert on public.content_blocks for insert to authenticated with check (user_id = auth.uid());
create policy content_blocks_update on public.content_blocks for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy content_blocks_delete on public.content_blocks for delete to authenticated using (user_id = auth.uid());

grant select on public.content_blocks to anon, authenticated;
grant insert, update, delete on public.content_blocks to authenticated;

create table public.content_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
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

alter table public.content_entries enable row level security;

create policy content_entries_read on public.content_entries for select to anon using (true);
create policy content_entries_read_own on public.content_entries for select to authenticated using (user_id = auth.uid());
create policy content_entries_insert on public.content_entries for insert to authenticated with check (user_id = auth.uid());
create policy content_entries_update on public.content_entries for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy content_entries_delete on public.content_entries for delete to authenticated using (user_id = auth.uid());

grant select on public.content_entries to anon, authenticated;
grant insert, update, delete on public.content_entries to authenticated;
