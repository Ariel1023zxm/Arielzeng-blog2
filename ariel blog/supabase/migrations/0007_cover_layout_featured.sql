alter table public.page_entries add column cover_url text not null default '';
alter table public.page_entries add column layout text not null default 'standard';
alter table public.page_entries add column featured boolean not null default false;
