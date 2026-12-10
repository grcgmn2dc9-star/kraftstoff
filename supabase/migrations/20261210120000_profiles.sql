-- Etappe 0: Profile & Einstellungen
-- Jede Zeile gehört genau einem Auth-User; Zugriff nur auf die eigene Zeile (RLS).

create type public.sex as enum ('male', 'female', 'diverse');
create type public.activity_level as enum ('sedentary', 'light', 'moderate', 'active', 'very_active');
create type public.body_goal as enum ('lose', 'maintain', 'gain');
create type public.weight_unit as enum ('kg', 'lbs');
create type public.color_mode as enum ('light', 'dark', 'system');

create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  display_name   text check (char_length(display_name) <= 60),
  sex            public.sex,
  birth_date     date check (birth_date > '1900-01-01'),
  height_cm      numeric(5, 1) check (height_cm between 50 and 260),
  activity_level public.activity_level,
  goal           public.body_goal,
  weight_unit    public.weight_unit not null default 'kg',
  locale         text not null default 'de' check (locale in ('de', 'en')),
  theme          text not null default 'kraftstoff' check (char_length(theme) <= 30),
  color_mode     public.color_mode not null default 'system',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

comment on table public.profiles is 'Benutzerprofil und App-Einstellungen (1:1 zu auth.users)';

alter table public.profiles enable row level security;

create policy "Profil lesen (eigenes)" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

create policy "Profil ändern (eigenes)" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- updated_at automatisch pflegen (wird von späteren Tabellen wiederverwendet)
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Profil automatisch bei Registrierung anlegen
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(new.raw_user_meta_data ->> 'display_name', 60));
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
