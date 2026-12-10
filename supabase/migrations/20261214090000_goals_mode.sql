-- Tagesziele automatisch aus Körperdaten berechnen (Standard) oder selbst festlegen
alter table public.profiles
  add column goals_mode text not null default 'auto' check (goals_mode in ('auto', 'manual'));
