-- 访问统计：匿名只能写，站长可读；只记录路径、时间和本地随机标识
create table public.page_views (
  id uuid primary key default gen_random_uuid(),
  path text not null default '',
  session_key text not null default '',
  created_at timestamptz not null default now()
);
alter table public.page_views enable row level security;
create policy page_views_insert on public.page_views for insert to anon, authenticated with check (true);
create policy page_views_read on public.page_views for select to authenticated using (true);
grant insert on public.page_views to anon, authenticated;
grant select on public.page_views to authenticated;
