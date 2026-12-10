# Kraftstoff – Nutzung nur auf Einladung

Die offene Registrierung ist abgeschaltet (`SIGNUP_OPEN = false` in `src/lib/auth/config.ts`).
Neue Personen – auch du selbst – kommen nur per Einladungsmail rein.

> Voraussetzung: eigener Mailversand (SMTP) in Supabase und die echte Domain als Site URL.
> Ohne eigenen SMTP verschickt Supabase Mails nur an Mitglieder des Supabase-Teams.

## Einmalig in Supabase einstellen

1. **Authentication → Sign In / Providers:** „Allow new users to sign up“ **ausschalten**.
   (Erst damit ist die Registrierung auch serverseitig gesperrt. Einladungen funktionieren weiter.)
2. **Authentication → URL Configuration:**
   - Site URL: `https://DEINE-DOMAIN`
   - Redirect URLs: `https://DEINE-DOMAIN/**`
3. **Authentication → Emails → SMTP Settings:** eigenen Mailserver eintragen (Zugangsdaten nur dort, nie in den Chat oder ins Repo).
4. **Authentication → Emails → Templates → „Invite user“:** Betreff und Text unten einfügen.
   Wichtig ist der Link mit `token_hash` – der Standard-Link funktioniert mit Kraftstoff nicht.

### Vorlage „Invite user“

**Betreff:** `Du bist zu Kraftstoff eingeladen 💪`

```html
<h2>Willkommen bei Kraftstoff!</h2>
<p>Du wurdest eingeladen, Kraftstoff zu nutzen – deine App für Ernährung und Training.</p>
<p>Tippe auf den Knopf, um deinen Namen und dein Passwort festzulegen:</p>
<p>
  <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=%2Fpasswort-neu%3Fwillkommen%3D1"
     style="display:inline-block;padding:12px 20px;border-radius:12px;background:#ea6106;color:#fff;text-decoration:none;font-weight:600">
    Einladung annehmen
  </a>
</p>
<p style="color:#666;font-size:14px">Der Link ist 24 Stunden gültig. Wenn du keine Einladung erwartet hast, kannst du diese Mail ignorieren.</p>
```

### Vorlage „Reset password“ (deutsch)

**Betreff:** `Neues Passwort für Kraftstoff`

```html
<h2>Passwort zurücksetzen</h2>
<p>Du hast ein neues Passwort für Kraftstoff angefordert.</p>
<p><a href="{{ .ConfirmationURL }}">Neues Passwort festlegen</a></p>
<p style="color:#666;font-size:14px">Wenn du das nicht warst, ignoriere diese Mail – dein Passwort bleibt unverändert.</p>
```

## Jemanden einladen

1. Supabase-Dashboard → **Authentication → Users → „Add user“ → „Send invitation“**.
2. E-Mail-Adresse eintragen, abschicken.
3. Die Person tippt in der Mail auf „Einladung annehmen“, legt Namen und Passwort fest und ist drin.

Zuerst lädst du dich selbst ein.

## Später öffentlich machen

`SIGNUP_OPEN` auf `true` setzen, in Supabase „Allow new users to sign up“ wieder einschalten –
und vorher Impressum und Datenschutzerklärung einbauen.
