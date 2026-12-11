-- Erinnerungen per Web Push
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Push-Abos (ein Gerät = ein Abo)
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000 and endpoint like 'https://%'),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  user_agent text check (char_length(user_agent) <= 300),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy "Eigene Abos lesen" on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy "Eigene Abos anlegen" on public.push_subscriptions for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Eigene Abos löschen" on public.push_subscriptions for delete to authenticated using (user_id = (select auth.uid()));

-- Einstellungen pro Nutzer (Uhrzeiten in Europe/Berlin)
create table public.reminder_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  water_enabled boolean not null default false,
  water_time time not null default '15:00',
  log_enabled boolean not null default false,
  log_time time not null default '20:00',
  training_enabled boolean not null default false,
  training_time time not null default '17:00',
  updated_at timestamptz not null default now()
);
alter table public.reminder_settings enable row level security;
create policy "Eigene Erinnerungen lesen" on public.reminder_settings for select to authenticated using (user_id = (select auth.uid()));
create policy "Eigene Erinnerungen anlegen" on public.reminder_settings for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Eigene Erinnerungen ändern" on public.reminder_settings for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Versandprotokoll: höchstens eine Erinnerung pro Art und Tag
create table public.reminder_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('water', 'log', 'training')),
  date date not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, date)
);
alter table public.reminder_log enable row level security;  -- keine Policies: nur der Server

-- Server-Schlüssel (VAPID, Cron-Geheimnis). Kein Zugriff für App-Nutzer.
create table public.server_keys (
  name text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
alter table public.server_keys enable row level security;   -- keine Policies
revoke all on public.server_keys from anon, authenticated;
revoke all on public.reminder_log from anon, authenticated;

insert into public.server_keys (name, value)
values ('cron_secret', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (name) do nothing;

-- Öffentlicher VAPID-Schlüssel für die App (der private bleibt in der Tabelle)
create or replace function public.vapid_public_key()
returns text language sql stable security definer set search_path = '' as $$
  select value from public.server_keys where name = 'vapid_public';
$$;
revoke all on function public.vapid_public_key() from public, anon;
grant execute on function public.vapid_public_key() to authenticated;

-- Alle 15 Minuten die Edge Function aufrufen
select cron.schedule('send-reminders', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://yfbltxlcejfvpasrzqqd.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select value from public.server_keys where name = 'cron_secret')),
    body := '{"mode":"cron"}'::jsonb,
    timeout_milliseconds := 20000
  );
$$);
