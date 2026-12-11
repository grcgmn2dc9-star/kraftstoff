-- Schnell eingetragene Einträge (nur kcal/Makros, ohne Lebensmittel)
alter table public.diary_entries
  add column if not exists quick boolean not null default false;
