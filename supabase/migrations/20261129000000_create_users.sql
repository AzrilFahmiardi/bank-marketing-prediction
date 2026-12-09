create table if not exists public.users (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  email text not null,
  password_hash text not null
);

create unique index if not exists users_email_lower_idx on public.users (lower(email));

-- Only the API (direct Postgres connection) reads and writes this table.
-- RLS without policies blocks the public anon/authenticated roles.
alter table public.users enable row level security;

alter table public.predictions
  add column if not exists user_id bigint references public.users(id) on delete set null;

alter table public.batch_jobs
  add column if not exists user_id bigint references public.users(id) on delete set null;

create index if not exists predictions_user_created_at_idx
  on public.predictions (user_id, created_at desc);

create index if not exists batch_jobs_user_created_at_idx
  on public.batch_jobs (user_id, created_at desc);
