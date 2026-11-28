-- 最终上线使用的表：page_blocks / page_entries（公开）+ private_entries（仅站长可见）
-- 访问模型（与 profile / socials 保持一致）：
--   select → anon, authenticated（公开内容，using (true)）
--   insert/update/delete → authenticated，且 owner_id = auth.uid()
-- 历史：sections / entries / blocks / block_entries / content_* 为过程中试建的表，前端已不引用。

create table public.page_blocks (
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

alter table public.page_blocks enable row level security;

create policy page_blocks_read on public.page_blocks for select using (true);
create policy page_blocks_insert on public.page_blocks for insert to authenticated with check (owner_id = auth.uid());
create policy page_blocks_update on public.page_blocks for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy page_blocks_delete on public.page_blocks for delete to authenticated using (owner_id = auth.uid());

grant select on public.page_blocks to anon, authenticated;
grant insert, update, delete on public.page_blocks to authenticated;

create table public.page_entries (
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

alter table public.page_entries enable row level security;

create policy page_entries_read on public.page_entries for select using (true);
create policy page_entries_insert on public.page_entries for insert to authenticated with check (owner_id = auth.uid());
create policy page_entries_update on public.page_entries for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy page_entries_delete on public.page_entries for delete to authenticated using (owner_id = auth.uid());

grant select on public.page_entries to anon, authenticated;
grant insert, update, delete on public.page_entries to authenticated;

