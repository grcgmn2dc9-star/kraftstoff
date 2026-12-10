# Kraftstoff

Web-App für Kalorien-/Makro-Tracking und Trainingsdokumentation, für Smartphones gebaut und als PWA installierbar.

- Spezifikation & Etappenplan: [`docs/SPEC.md`](docs/SPEC.md)
- Deployment auf Hostinger: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)

## Stack

Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · Supabase (Postgres, Auth, RLS – Region Frankfurt) · next-intl (DE/EN)

## Lokal starten

```bash
cp .env.example .env.local   # Werte eintragen
npm install
npm run dev                  # http://localhost:3000
```

Weitere Befehle: `npm run build`, `npm start`, `npm run lint`.

## Projektstruktur

```
src/
  app/
    (auth)/            Login, Registrierung, Passwort vergessen + Server Actions
    (app)/             Eingeloggter Bereich mit Tab-Leiste
      einstellungen/   Profil, Theme, Modus, Sprache, Einheiten
    auth/confirm/      Ziel der Links aus Bestätigungs-/Passwort-Mails
    manifest.ts        PWA-Manifest
  components/          UI-Bausteine, Navigation
  i18n/request.ts      Sprache aus Cookie
  lib/
    supabase/          Supabase-Clients (Browser, Server, Proxy)
    auth/              Session-Helfer, Fehlertexte, Cookie-Sync
    preferences.ts     Themes, Modi, Sprachen, Einheiten
  proxy.ts             Session-Refresh + Zugriffsschutz (früher „middleware“)
messages/              Übersetzungen (de.json, en.json)
supabase/migrations/   Datenbankschema als SQL-Migrationen
```

## Themes

Acht Farbthemen (`data-theme` auf `<html>`), jeweils hell/dunkel/System (`data-mode`).
Die Farben stehen als CSS-Variablen in `src/app/globals.css`; ein neues Theme braucht nur
einen Eintrag dort und in `src/lib/preferences.ts`.

Die Einstellung wird im Profil gespeichert und zusätzlich als Cookie, damit die Seite
direkt im richtigen Theme gerendert wird (kein Flackern).

## Datenbank

Migrationen liegen in `supabase/migrations/` und sind bereits im Supabase-Projekt eingespielt.
Jede Tabelle mit Nutzerdaten hat Row Level Security: Nutzer sehen nur ihre eigenen Daten.
