-- 内容模型：板块 / 条目 / 社交链接 / 站点资料 / 站长身份
-- 五类内容共用一张 entries 表，由 sections.template 决定前台呈现方式。
-- 权限模型：每行带 owner_id；写操作要求 owner_id = auth.uid()。
-- 种子行 owner_id 为空，站长首次登录后由前端认领（写入自己的 uid）。

create table public.site_admins (
  user_id uuid primary key,
  created_at timestamptz not null default now()
);

create table public.profile (
  id integer primary key default 1 check (id = 1),
  owner_id uuid,
  name text not null default '',
  latin text not null default '',
  tagline text not null default '',
  deck text not null default '',
  location text not null default '',
  updated_at timestamptz not null default now()
);

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid,
  kind text not null default 'entry',
  title text not null default '',
  subtitle text not null default '',
  template text not null default 'list' check (template in ('list', 'cards', 'timeline', 'prose', 'gallery')),
  position integer not null default 0,
  visible boolean not null default true,
  visibility text not null default 'public' check (visibility in ('public', 'inside')),
  created_at timestamptz not null default now()
);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid,
  section_id uuid not null references public.sections (id) on delete cascade,
  title text not null default '',
  body text not null default '',
  excerpt text not null default '',
  tag text not null default '',
  date_label text not null default '',
  visibility text not null default 'public' check (visibility in ('public', 'inside', 'draft')),
  position integer not null default 0,
  slug text unique,
  created_at timestamptz not null default now()
);

create table public.socials (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid,
  platform text not null default '',
  note text not null default '',
  url text not null default '',
  position integer not null default 0
);

create index entries_section_idx on public.entries (section_id, position);
create index sections_position_idx on public.sections (position);

alter table public.profile enable row level security;
alter table public.sections enable row level security;
alter table public.entries enable row level security;
alter table public.socials enable row level security;
alter table public.site_admins enable row level security;

create policy admins_read on public.site_admins
  for select to authenticated using (true);
create policy admins_claim on public.site_admins
  for insert to authenticated with check (user_id = auth.uid());

create policy profile_read on public.profile
  for select using (true);
create policy profile_insert on public.profile
  for insert to authenticated with check (owner_id = auth.uid());
create policy profile_update on public.profile
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
create policy profile_delete on public.profile
  for delete to authenticated using (owner_id = auth.uid());

create policy sections_read on public.sections
  for select using (visible and visibility = 'public');
create policy sections_insert on public.sections
  for insert to authenticated with check (owner_id = auth.uid());
create policy sections_update on public.sections
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
create policy sections_delete on public.sections
  for delete to authenticated using (owner_id = auth.uid());

create policy entries_read on public.entries
  for select using (visibility = 'public');
create policy entries_insert on public.entries
  for insert to authenticated with check (owner_id = auth.uid());
create policy entries_update on public.entries
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
create policy entries_delete on public.entries
  for delete to authenticated using (owner_id = auth.uid());

create policy socials_read on public.socials
  for select using (true);
create policy socials_insert on public.socials
  for insert to authenticated with check (owner_id = auth.uid());
create policy socials_update on public.socials
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
create policy socials_delete on public.socials
  for delete to authenticated using (owner_id = auth.uid());

grant select on public.profile, public.sections, public.entries, public.socials to anon, authenticated;
grant select, insert on public.site_admins to authenticated;
grant insert, update, delete on public.profile, public.sections, public.entries, public.socials to authenticated;

