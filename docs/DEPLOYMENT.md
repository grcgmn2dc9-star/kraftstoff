# Deployment

## 1. Supabase einrichten (einmalig)

Im Supabase-Dashboard des Projekts **Kraftstoff**:

1. **Authentication → URL Configuration**
   - *Site URL*: die spätere Adresse der App, z. B. `https://kraftstoff.deine-domain.de`
   - *Redirect URLs*: dieselbe Adresse mit `/**` anhängen, also `https://kraftstoff.deine-domain.de/**`,
     und für lokale Tests `http://localhost:3000/**`
   Ohne diese Einträge führen die Links in Bestätigungs- und Passwort-Mails ins Leere.
2. **Authentication → Emails → SMTP Settings** (vor echtem Betrieb)
   Der eingebaute Mailversand von Supabase schafft nur wenige Mails pro Stunde und ist
   nur zum Testen gedacht. Hier ein eigenes Postfach eintragen (z. B. eines bei Hostinger).
3. Optional: **Authentication → Emails → Templates** auf Deutsch übersetzen.

## 2. Hostinger

> Prüfe vor dem Kauf, ob dein Tarif **Node.js-Web-Apps** unterstützt
> (nach aktuellem Stand Business Webhosting und Cloud Hosting).

1. In hPanel eine neue **Node.js-Web-App** anlegen und das GitHub-Repository
   `kraftstoff` verbinden (alternativ: Projekt als ZIP hochladen).
2. Framework **Next.js** wählen bzw. die Befehle setzen:
   - Build: `npm run build`
   - Start: `npm start`
   - Node-Version: 22 oder neuer
3. **Umgebungsvariablen** setzen (Werte siehe `.env.example`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` (die öffentliche Adresse der App)
   Da `NEXT_PUBLIC_*`-Werte beim Build eingebaut werden, nach einer Änderung neu bauen.
4. Domain verbinden und **SSL aktivieren**. HTTPS ist Pflicht: Ohne HTTPS funktionieren
   Kamera (Barcode-Scanner) und PWA-Installation nicht.
5. Testen: Registrieren → Mail bestätigen → Einloggen → Theme wechseln.
