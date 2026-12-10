# Kraftstoff – Spezifikation V1

> Arbeitstitel: **Kraftstoff** · Stand: 10.12.2026 · Status: **Freigegeben** – Etappe 0 bis 3 umgesetzt

## 1. Rahmen

| Punkt | Entscheidung |
|---|---|
| Nutzerkreis | Kleiner Kreis (Freunde/Familie), Registrierung per E-Mail + Passwort |
| Geräte | Mobile-first, als PWA installierbar; Desktop funktioniert mit |
| Offline | Nicht in V1 (später als eigene Etappe denkbar) |
| Sprache | Deutsch; Übersetzungsstruktur von Anfang an, Englisch in Etappe 4 |
| Design | Clean & minimal, große Touch-Flächen, 6–8 Themes, je hell + dunkel |
| Hosting | Hostinger Node.js-Webhosting |
| Datenbank / Auth | Supabase, Region Frankfurt (eu-central-1) |

## 2. Tech-Stack

- **Next.js 16** (App Router, TypeScript). `cacheComponents` vorerst aus: fast alle Seiten sind nutzerbezogen, klassisches Rendering pro Request ist hier einfacher
- **Supabase**: Postgres, Auth, Row Level Security (jeder sieht nur eigene Daten)
- **@supabase/ssr** für Login-Sessions in Next.js
- **Tailwind CSS 4** mit eigenen, schlanken UI-Komponenten (im Stil von shadcn/ui, ohne Zusatzpakete); Themes über CSS-Variablen, Icons von **lucide-react**
- **next-intl** für Übersetzungen
- **Barcode-Scan**: native `BarcodeDetector`-API, Fallback **ZXing** (iOS/Safari)
- **Open Food Facts** als Produktdatenquelle (Lizenz ODbL → Quellenhinweis in der App)
- **Recharts** für Diagramme, **Zod** für Validierung
- Datenbankschema als **SQL-Migrationen im Repo** (versioniert, reproduzierbar)

## 3. Funktionsumfang

### 3.1 Konto & Einstellungen
- Registrieren, Einloggen, Passwort vergessen, E-Mail-Bestätigung
- Profil: Name, Geschlecht, Geburtsdatum, Größe, Aktivitätslevel, Ziel (Diät / Halten / Aufbau)
- Ziele: Berechnung nach Mifflin-St Jeor × Aktivitätsfaktor ± Zielanpassung; Makro-Vorschlag (z. B. Protein 2 g/kg); alles manuell überschreibbar
- Theme-Auswahl (6–8 Themes) + Modus hell / dunkel / System
- Einheiten kg / lbs (intern immer kg gespeichert)
- Sprache DE / EN (EN-Texte ab Etappe 4)
- Datenexport (CSV/JSON) und Account löschen (Etappe 4)

### 3.2 Ernährung
- Tagesansicht mit Mahlzeiten Frühstück, Mittag, Abend, Snacks
- Fortschrittsringe/-balken: Kalorien, Protein, Kohlenhydrate, Fett vs. Ziel
- Lebensmittel hinzufügen über: **Barcode-Scan**, Suche, zuletzt verwendet, Favoriten
- Gescannte Produkte werden beim jeweiligen Nutzer gespeichert (kein globaler Cache – so kann niemand Daten für andere schreiben)
- Die Textsuche durchsucht eigene und bereits gescannte Lebensmittel. Die Online-Textsuche von Open Food Facts verlangt inzwischen ein Konto und ist daher (noch) nicht angebunden
- Fehlende/falsche Produktdaten: manuell anlegen bzw. als eigene Version korrigieren
- Mengen in Gramm oder Portionen
- Einträge speichern eine **Nährwert-Kopie** → spätere Produktänderungen verfälschen alte Tage nicht
- Rezepte/Vorlagen: aus Zutaten zusammenstellen, Portionen festlegen, mit einem Klick eintragen
- Körpergewicht mit Verlaufsgraph; Körpermaße (Bauch, Brust, Hüfte, Arm, Oberschenkel, …)

### 3.3 Training
- Übungsdatenbank: ca. 60 Standardübungen (Name, Muskelgruppe primär/sekundär, Equipment, Typ Kraft/Cardio) + eigene Übungen
- Trainingspläne: Plan → Einheiten (z. B. Push/Pull/Legs oder A/B/C), optional Wochentag zugeordnet → Übungen mit Zielsätzen, Wiederholungsbereich, Pausenzeit, Supersatz-Gruppe
- Pläne anlegen, bearbeiten, duplizieren, aktiv setzen
- Training starten (aus Plan-Einheit oder frei), Übungen unterwegs hinzufügen/tauschen
- Pro Satz: Wiederholungen, Gewicht, RPE/RIR, Satztyp (Aufwärm, normal, Drop, bis Versagen), abhaken
- Cardio: Dauer, Distanz, optional Kalorien
- **Anzeige der letzten Werte** pro Übung beim Training
- Pausen-Timer startet automatisch nach abgehaktem Satz
- Notizen pro Übung und Training
- Trainingshistorie

### 3.4 Statistik
- Fortschrittsgraph pro Übung (max. Gewicht, geschätztes 1RM)
- Persönliche Rekorde automatisch erkennen und markieren
- Wochenvolumen pro Muskelgruppe

## 4. Seitenstruktur

```
/login, /registrieren, /passwort-vergessen
/                      Dashboard (heute: Kalorien, nächstes Training)
/ernaehrung            Tagebuch (Datumsauswahl)
/ernaehrung/hinzufuegen  Suche / Scan / Favoriten
/ernaehrung/scan       Kamera-Scanner
/ernaehrung/lebensmittel   eigene Lebensmittel
/ernaehrung/rezepte    Rezepte & Vorlagen
/koerper               Gewicht & Maße
/training              Übersicht, aktiver Plan, Historie
/training/plaene/[id]  Plan bearbeiten
/training/session/[id] laufendes Training
/training/uebungen     Übungsdatenbank
/statistik             Fortschritt, Rekorde, Volumen
/einstellungen         Profil, Ziele, Theme, Einheiten, Sprache, Daten
```
Navigation am Handy: untere Tab-Leiste (Dashboard · Ernährung · Training · Statistik · Einstellungen).

## 5. Datenmodell (Supabase / Postgres)

Alle Tabellen mit `user_id` haben RLS: Zugriff nur, wenn `user_id = auth.uid()`.
Gemeinsame Daten (Standardübungen, gecachte Open-Food-Facts-Produkte) sind für alle lesbar, aber nicht schreibbar.

| Tabelle | Wichtige Felder |
|---|---|
| `profiles` | id (= auth user), display_name, sex, birth_date, height_cm, activity_level, goal, weight_unit, locale, theme, color_mode |
| `nutrition_goals` | user_id, kcal, protein_g, carbs_g, fat_g, valid_from |
| `foods` | id, owner_id (null = global), barcode, name, brand, source (off/custom), kcal/protein/carbs/fat/sugar/fiber/salt je 100 g, serving_g |
| `food_favorites` | user_id, food_id |
| `recipes` | id, user_id, name, servings |
| `recipe_items` | recipe_id, food_id, amount_g |
| `diary_entries` | id, user_id, date, meal, food_id / recipe_id, amount_g bzw. servings, **Snapshot**: name, kcal, protein, carbs, fat |
| `body_weights` | user_id, date, weight_kg |
| `body_measurements` | user_id, date, waist_cm, chest_cm, hips_cm, arm_cm, thigh_cm, … |
| `exercises` | id, owner_id (null = Standard), name, type (strength/cardio), muscle_primary, muscles_secondary[], equipment |
| `plans` | id, user_id, name, is_active |
| `plan_days` | id, plan_id, name, weekday (optional), position |
| `plan_exercises` | id, plan_day_id, exercise_id, position, superset_group, target_sets, reps_min, reps_max, rest_seconds, notes |
| `workouts` | id, user_id, plan_day_id (optional), started_at, finished_at, notes |
| `workout_exercises` | id, workout_id, exercise_id, position, superset_group, notes |
| `workout_sets` | id, workout_exercise_id, position, set_type, reps, weight_kg, rpe, rir, duration_s, distance_m, completed |

## 6. Etappen

| Etappe | Inhalt | Fertig, wenn … |
|---|---|---|
| **0 – Fundament** ✅ | Projekt-Setup, Supabase-Anbindung, Migrationen, Auth, Layout, Tab-Navigation, Theme-System, i18n-Struktur, Deployment-Test bei Hostinger | Login funktioniert live auf Hostinger, Theme umschaltbar |
| **1 – Ernährung** ✅ | Profil + Zielberechnung, Tagebuch, Suche, Barcode-Scan, eigene Lebensmittel, Favoriten (Körpergewicht-Tabelle vorgezogen, da für die Zielberechnung nötig) | Produkt scannen → steht mit Makros im Tagebuch |
| **2 – Training** ✅ | Übungsdatenbank, Pläne, Trainingslog, letzte Werte, Pausen-Timer, Supersätze, Cardio | Komplettes Training aus Plan dokumentierbar |
| **3 – Auswertung & Körper** ✅ | Rezepte/Vorlagen, Gewicht, Körpermaße, Fortschrittsgraph, PRs, Volumen | Graphen zeigen echte Daten |
| **4 – Abrundung** | Englisch, Datenexport, Account löschen, PWA-Feinschliff | App vollständig zweisprachig, DSGVO-Funktionen da |

## 7. Hinweise & Risiken

- **E-Mail-Versand**: Der eingebaute Mailversand von Supabase ist stark limitiert (wenige Mails/Stunde). Für den Echtbetrieb eigenes SMTP hinterlegen (z. B. Hostinger-Mailpostfach).
- **Hostinger-Tarif**: Node.js-Apps gibt es nur in bestimmten Tarifen (Business / Cloud). Vor Etappe 0 prüfen.
- **Kamera** funktioniert nur über HTTPS – lokal und auf Hostinger mit SSL.
- **Open-Food-Facts-Daten** sind nicht immer vollständig → Korrekturfunktion ist eingeplant.
- **Kein medizinischer Rat**: Zielberechnung ist eine Schätzung, Hinweis in der App.


## Umsetzungsnotizen Etappe 2 (Training)

- **Start:** Vorschlag der nächsten Einheit (Wochentage: heute bzw. nächste; Rotation: nach der zuletzt trainierten). Andere Einheit oder freies Training jederzeit möglich. Nur ein laufendes Training pro Person.
- **Vorbelegung:** Werte vom letzten Mal (inkl. Satzart), sonst Planziele. „Zuletzt“-Spalte grau daneben.
- **Speichern:** jeder Satz sofort (beim Verlassen eines Feldes und beim Abhaken) – Training überlebt Neuladen/App-Schließen.
- **Pause:** startet beim Abhaken automatisch, ±15 s, Vibration + Ton, Bildschirm bleibt wach (Wake Lock). Zustand in localStorage.
- **Supersätze:** im Plan per Ketten-Symbol verbinden. Beim Abhaken Sprung zur nächsten Übung der Gruppe; Pause erst nach der letzten.
- **Satzarten:** Normal (Standard), Aufwärmen (A), Drop (D), Bis Versagen (V) – per Tipp auf die Satznummer, dort auch Satz löschen.
- **Anstrengung:** gespeichert als RIR, Anzeige RIR oder RPE (= 10 − RIR) laut Einstellung.
- **Volumen:** ohne Aufwärmsätze; Kurzhantel ×2; Körpergewicht-Übungen = letztes Körpergewicht + Zusatz.
- **Beenden:** nicht abgehakte Sätze und leere Übungen werden entfernt; Zusammenfassung mit Dauer, Sätzen, Volumen und neuen Bestwerten (höchstes Gewicht bzw. geschätztes 1RM nach Epley, nur ≤ 12 Wdh., erst ab dem zweiten Training einer Übung).
- **Übungen:** 70 Standardübungen + eigene. Eigene Übungen, die schon trainiert wurden, sind gegen Löschen geschützt (Verlauf bleibt).
- **Pläne:** mehrere, einer aktiv; duplizieren; Einheiten/Übungen sortieren; Ziele Sätze, Wdh.-Bereich, Pause.

## Umsetzungsnotizen Etappe 3 (Auswertung & Körper)

- **Rezepte/Vorlagen** (`/ernaehrung/rezepte`): Zutaten aus eigenen/gescannten Lebensmitteln, Gesamtportionen, Nährwerte pro Portion live. Eintragen in Portionen (Tab „Rezepte“ beim Hinzufügen); der Tagebucheintrag speichert eine Nährwert-Kopie und lässt sich später in Portionen ändern. Ein Lebensmittel, das in einem Rezept steckt, kann nicht gelöscht werden.
- **Körper** (`/koerper`, erreichbar über Statistik): Gewicht mit Verlaufsgraph (30 T / 90 T / 1 J / Alle), Körpermaße (Bauch, Brust, Hüfte, Hals, Oberarm, Oberschenkel, Wade, Körperfett %) mit Graph je Maß. Gleiches Datum überschreibt.
- **Statistik**: Arbeitssätze pro Woche (8 Wochen, Woche wählbar) und pro Muskelgruppe (Hauptmuskel 1, Nebenmuskeln ½). Persönliche Rekorde je Übung (geschätztes 1RM nach Epley aus 1–12 Wdh., höchstes Gewicht, bei Körpergewicht meiste Wdh.), „Neu“-Markierung für Rekorde der letzten 7 Tage. Fortschrittsgraph je Übung (1RM, Gewicht, Wdh., Volumen).
- **Graphen**: eigene SVG-Komponente ohne Bibliothek – eine Datenreihe, Fadenkreuz + Tooltip (Touch, Maus, Pfeiltasten), Tabellenansicht, Farben aus dem aktiven Theme (hell/dunkel).
- Auswertungen laufen als Postgres-Funktionen mit `security invoker` → RLS gilt, jede Person sieht nur ihre Daten.

## Umsetzungsnotizen Etappe 4 (Englisch, Export, Konto löschen)

- **Englisch:** alle Texte in `messages/en.json` (gleiche Schlüssel wie `de.json`, fehlende Schlüssel fallen auf Deutsch zurück). Zahlen, Daten und Seitentitel richten sich nach der Sprache (`85,5` ↔ `85.5`, `9. Dez.` ↔ `Dec 9`). Die 70 Standardübungen haben englische Namen (`exercises.name_en`); die Suche findet beide Sprachen. Eigene Übungen, Pläne und Lebensmittel bleiben, wie sie angelegt wurden.
- **Datenexport** (`/einstellungen/export`): eine JSON-Datei mit allen eigenen Daten (Profil, Ziele, Tagebuch, eigene Lebensmittel, Favoriten, Rezepte, Übungen, Pläne, Trainings mit Sätzen, Gewicht, Maße). Einheiten: kg, cm, m, s.
- **Konto löschen:** nur mit Passwort. Die Server-Action meldet sich damit neu an; die Datenbankfunktion `delete_my_account()` prüft, dass die Passwort-Anmeldung höchstens 5 Minuten alt ist, und löscht dann den Nutzer – alle Daten fallen per Kaskade mit. Danach Weiterleitung zur Anmeldung mit Bestätigung.
- **Bewusste Advisor-Warnung:** `delete_my_account()` ist `security definer` und für angemeldete Nutzer aufrufbar (Supabase meldet das als WARN). Das ist gewollt: So braucht der Server auf Hostinger keinen Service-Role-Schlüssel, und die Funktion löscht ausschließlich das eigene Konto nach frischer Passwortprüfung.
- Fremdschlüssel `workout_exercises → exercises` und `recipe_items → foods` stehen auf NO ACTION statt RESTRICT, damit die Kaskade beim Konto-Löschen durchläuft. Eine benutzte Übung oder ein Lebensmittel im Rezept lässt sich weiterhin nicht einzeln löschen.

## Nur auf Einladung (vor dem Start)

- Registrierung geschlossen (`SIGNUP_OPEN = false`); `/registrieren` zeigt „Nur auf Einladung“, die Login-Seite hat keinen Registrieren-Link mehr.
- Einladung über das Supabase-Dashboard; der Link führt über `/auth/confirm` auf `/passwort-neu?willkommen=1`, wo Name und Passwort festgelegt werden.
- Einrichtung und Mailvorlagen: `docs/EINLADUNGEN.md`.

## Automatische Tagesziele

- Zielrechner (`/einstellungen/ziele`) mit Schalter **Automatisch** (Standard) / **Selbst festlegen** (`profiles.goals_mode`).
- Automatisch: Kalorien und Makros werden live aus Geschlecht, Alter, Größe, Gewicht, Aktivität und Ziel berechnet (Mifflin-St Jeor, siehe `suggestGoals`) und beim Speichern serverseitig neu gerechnet – Eingaben im Browser werden nicht übernommen.
- Neues Gewicht unter „Körper“: Im Modus Automatisch fragt die App, ob die neu berechneten Ziele ab heute gelten sollen („Übernehmen“ / „Nicht jetzt“). Nachgefragt wird nur bei merklicher Änderung (≥ 50 kcal oder ≥ 5 g Protein), damit normale Tagesschwankungen nicht nerven.
- Selbst festlegen: eigene Werte, der berechnete Vorschlag bleibt als Hilfe sichtbar; keine Nachfrage bei neuem Gewicht.

## Startseite & Wasser

- **Startseite:** Datum + Begrüßung, Spruch des Tages (40 eigene Sprüche DE/EN, für alle gleich, täglich wechselnd – `src/lib/quotes.ts`), Ernährung heute mit Kalorien- und Makrobalken, Wasser, nächstes Training + Trainings diese Woche, Gewicht mit Veränderung zum Eintrag vor ≥ 7 Tagen.
- **Wasser:** Tabelle `water_intake` (eine Zeile pro Tag), atomares Zählen über `add_water(date, delta)` (security invoker, RLS). Karte auf der Startseite und im Ernährungstagebuch (dort auch für vergangene Tage, nicht für zukünftige). „+ Glas (250 ml)“ und „−“; schnelle Tipps werden 0,5 s gesammelt und gebündelt gespeichert.
- **Trinkziel:** `profiles.water_goal_ml` (Standard 2,5 l, 0,5–8 l in 250-ml-Schritten), einstellbar unter Einstellungen → Ernährung.
