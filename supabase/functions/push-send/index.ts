// Отправка уведомлений (задеплоено в Supabase как push-send, verify_jwt выключен — проверка своя).
// 1) Таймер в базе (pg_cron) зовёт её каждые 5 минут с секретным ключом — шлём всё, чему пришло время.
// 2) Приложение зовёт её с токеном входа и {test:true} — шлём тестовое уведомление только этому человеку.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: cfg, error: ce } = await sb.rpc("push_config");
  if (ce) return json({ error: "config" }, 500);
  const c: Record<string, string> = Object.fromEntries((cfg ?? []).map((r: { k: string; v: string }) => [r.k, r.v]));
  webpush.setVapidDetails("https://moraxxvi.github.io/gym-app/", c.vapid_public, c.vapid_private);

  const send = async (userIds: string[], msgs: Map<string, { title: string; body: string; kind: string }[]>) => {
    const { data: subs, error: se } = await sb.from("push_subs").select("endpoint,user_id,p256dh,auth").in("user_id", userIds);
    let ok = 0, gone = 0; const errors: unknown[] = [];
    if (se) { console.error("subs read failed", se.message); errors.push({ db: se.message }); }
    for (const s of subs ?? []) for (const m of msgs.get(s.user_id) ?? []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: m.title, body: m.body, tag: m.kind }), { TTL: 3600 * 6 });
        ok++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        const err = { host: new URL(s.endpoint).host, code, body: String((e as { body?: string }).body ?? (e as Error).message ?? e).slice(0, 300) };
        console.error("push failed", JSON.stringify(err)); errors.push(err);
        if (code === 404 || code === 410) { await sb.from("push_subs").delete().eq("endpoint", s.endpoint); gone++; }
      }
    }
    return { ok, gone, subs: subs?.length ?? 0, errors };
  };

  // Тест от приложения: только себе
  const auth = req.headers.get("authorization") ?? "";
  if (req.headers.get("x-cron-key") !== c.cron_key) {
    const token = auth.replace(/^Bearer\s+/i, "");
    const { data: u } = token ? await sb.auth.getUser(token) : { data: { user: null } };
    if (!u?.user) return json({ error: "unauthorized" }, 401);
    const r = await send([u.user.id], new Map([[u.user.id, [{ title: "🔥 Уведомления работают!", body: "Так будет выглядеть напоминание про огонёк.", kind: "test" }]]]));
    return json(r);
  }

  // Плановая отправка
  const now = Date.now();
  const { data: due, error: de } = await sb.from("push_queue").select("id,user_id,title,body,kind,at").is("sent_at", null)
    .lte("at", new Date(now).toISOString()).order("at").limit(500);
  if (de) { console.error("queue read failed", de.message); return json({ error: de.message }, 500); }
  if (!due?.length) return json({ due: 0 });
  const fresh = due.filter((d) => now - Date.parse(d.at) < 3 * 3600e3);   // опоздавшие больше чем на 3 часа не шлём
  const msgs = new Map<string, { title: string; body: string; kind: string }[]>();
  for (const d of fresh) {
    const a = msgs.get(d.user_id) ?? [];
    if (!a.some((x) => x.kind === d.kind)) a.push(d);   // одно уведомление каждого вида за раз
    msgs.set(d.user_id, a);
  }
  const r = fresh.length ? await send([...msgs.keys()], msgs) : { ok: 0, gone: 0 };
  await sb.from("push_queue").update({ sent_at: new Date().toISOString() }).in("id", due.map((d) => d.id));
  return json({ due: due.length, ...r });
});
