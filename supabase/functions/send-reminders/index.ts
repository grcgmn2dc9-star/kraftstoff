// Verschickt Erinnerungen per Web Push.
//  - mode "cron": alle 15 Min. von pg_cron aufgerufen (Header x-cron-secret)
//  - mode "init" / "test": von der App mit dem Login-Token des Nutzers
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

type Kind = "water" | "log" | "training";
type Sub = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };

const TZ = "Europe/Berlin";
const WINDOW_MIN = 180; // Erinnerung nur bis 3 h nach der eingestellten Uhrzeit
const SITE = "https://dandy-linen-bat-70.hostingersite.com";

const TEXTS: Record<string, Record<Kind | "test", { title: string; body: string; url: string }>> = {
  de: {
    water: { title: "Zeit für ein Glas Wasser 💧", body: "Dein Trinkziel für heute ist noch nicht erreicht.", url: "/" },
    log: { title: "Schon eingetragen?", body: "Heute ist noch nichts im Ernährungstagebuch. Ein Eintrag dauert 10 Sekunden.", url: "/ernaehrung" },
    training: { title: "Heute ist Trainingstag 💪", body: "Dein Plan sieht heute ein Training vor. Los geht's!", url: "/training" },
    test: { title: "Kraftstoff", body: "Erinnerungen funktionieren auf diesem Gerät.", url: "/einstellungen" },
  },
  en: {
    water: { title: "Time for a glass of water 💧", body: "You haven't reached today's water goal yet.", url: "/" },
    log: { title: "Logged anything yet?", body: "Your food diary is empty today. Logging takes 10 seconds.", url: "/ernaehrung" },
    training: { title: "It's training day 💪", body: "Your plan has a workout scheduled for today. Let's go!", url: "/training" },
    test: { title: "Kraftstoff", body: "Reminders work on this device.", url: "/einstellungen" },
  },
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...cors } });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
};

function berlinNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" })
      .formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  const iso = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday) + 1;
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute), weekday: iso };
}
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

async function keys(db: SupabaseClient) {
  const { data } = await db.from("server_keys").select("name, value").in("name", ["vapid_public", "vapid_private", "cron_secret"]);
  const m = Object.fromEntries((data ?? []).map((r) => [r.name, r.value as string]));
  if (!m.vapid_public || !m.vapid_private) {
    const k = webpush.generateVAPIDKeys();
    // ignoreDuplicates: falls zwei Aufrufe gleichzeitig erzeugen, gewinnt der erste
    await db.from("server_keys").upsert(
      [{ name: "vapid_public", value: k.publicKey }, { name: "vapid_private", value: k.privateKey }],
      { onConflict: "name", ignoreDuplicates: true },
    );
    const { data: again } = await db.from("server_keys").select("name, value").in("name", ["vapid_public", "vapid_private"]);
    for (const r of again ?? []) m[r.name] = r.value;
  }
  webpush.setVapidDetails(SITE, m.vapid_public, m.vapid_private);
  return m;
}

async function sendTo(db: SupabaseClient, subs: Sub[], payload: object) {
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        { TTL: 60 * 60 * 3, urgency: "normal" },
      );
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      // Abo abgelaufen oder widerrufen → entfernen
      if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("id", s.id);
      else console.error("push failed", code, (e as Error).message);
    }
  }
  return sent;
}

async function isDue(db: SupabaseClient, userId: string, kind: Kind, date: string, weekday: number, waterGoal: number) {
  if (kind === "water") {
    const { data } = await db.from("water_intake").select("ml").eq("user_id", userId).eq("date", date).maybeSingle();
    return (data?.ml ?? 0) < waterGoal;
  }
  if (kind === "log") {
    const { count } = await db.from("diary_entries").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("date", date);
    return (count ?? 0) === 0;
  }
  // Training: aktiver Plan mit Wochentagen, heute ist ein Plantag, heute noch kein Training
  const { data: plan } = await db.from("plans").select("id, schedule_mode").eq("user_id", userId).eq("is_active", true).maybeSingle();
  if (!plan || plan.schedule_mode !== "weekdays") return false;
  const { count: days } = await db.from("plan_days").select("id", { count: "exact", head: true })
    .eq("plan_id", plan.id).eq("weekday", weekday);
  if (!days) return false;
  const since = new Date(Date.now() - 30 * 3600 * 1000).toISOString();
  const { data: recent } = await db.from("workouts").select("started_at").eq("user_id", userId).gte("started_at", since);
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });
  const day = (d: Date) => fmt.format(d);
  return !(recent ?? []).some((w) => day(new Date(w.started_at)) === date);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const body = await req.json().catch(() => ({}));
  const k = await keys(db);

  /* ---------- Aufruf aus der App (eingeloggter Nutzer) ---------- */
  if (body.mode === "init" || body.mode === "test") {
    const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return json({ error: "unauthorized" }, 401);
    if (body.mode === "init") return json({ publicKey: k.vapid_public });
    const [{ data: subs }, { data: profile }] = await Promise.all([
      db.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").eq("user_id", user.id),
      db.from("profiles").select("locale").eq("id", user.id).maybeSingle(),
    ]);
    const t = TEXTS[profile?.locale === "en" ? "en" : "de"].test;
    const sent = await sendTo(db, (subs ?? []) as Sub[], { ...t, tag: "test" });
    return json({ sent });
  }

  /* ---------- Zeitgesteuert (pg_cron) ---------- */
  if (!k.cron_secret || req.headers.get("x-cron-secret") !== k.cron_secret) return json({ error: "unauthorized" }, 401);
  const now = berlinNow();
  const { data: settings } = await db.from("reminder_settings").select("*")
    .or("water_enabled.eq.true,log_enabled.eq.true,training_enabled.eq.true");
  let sent = 0;
  for (const s of settings ?? []) {
    const due: Kind[] = (["water", "log", "training"] as Kind[]).filter((kind) => {
      if (!s[`${kind}_enabled`]) return false;
      const diff = now.minutes - toMin(s[`${kind}_time`]);
      return diff >= 0 && diff < WINDOW_MIN;
    });
    if (!due.length) continue;
    const { data: already } = await db.from("reminder_log").select("kind").eq("user_id", s.user_id).eq("date", now.date);
    const open = due.filter((kind) => !(already ?? []).some((a) => a.kind === kind));
    if (!open.length) continue;
    const [{ data: subs }, { data: profile }] = await Promise.all([
      db.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").eq("user_id", s.user_id),
      db.from("profiles").select("locale, water_goal_ml").eq("id", s.user_id).maybeSingle(),
    ]);
    if (!subs?.length) continue;
    const texts = TEXTS[profile?.locale === "en" ? "en" : "de"];
    for (const kind of open) {
      // Erst eintragen (verhindert Doppelversand bei überlappenden Läufen), dann prüfen und senden
      const { error } = await db.from("reminder_log").insert({ user_id: s.user_id, kind, date: now.date });
      if (error) continue;
      if (await isDue(db, s.user_id, kind, now.date, now.weekday, profile?.water_goal_ml ?? 2500)) {
        sent += await sendTo(db, subs as Sub[], { ...texts[kind], tag: kind });
      }
    }
  }
  return json({ ok: true, sent, at: now });
});
