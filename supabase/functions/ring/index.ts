// "ring": sends Hotel Mamá's reminders as notifications. The scheduler calls it once a minute.
// It makes its own push keys the first time and keeps them in app_secrets.
// Deploy with "Verify JWT" switched off: the scheduler uses its own password, checked below.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

// The new secret key comes first: Supabase is retiring the older service_role key in early 2027.
const serverKey = String(Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'))[0] || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '');
const admin = createClient(Deno.env.get('SUPABASE_URL')!, serverKey, { auth: { persistSession: false } });
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

type Keys = { publicKey: string; privateKey: string };
type Ring = { at: number; title: string; body: string; tag: string };
const secret = async (key: string) => (await admin.from('app_secrets').select('value').eq('key', key).maybeSingle()).data?.value as string | undefined;

async function pushKeys(): Promise<Keys> {
  const have = await secret('vapid');
  if (have) return JSON.parse(have);
  const fresh = webpush.generateVAPIDKeys();
  const { error } = await admin.from('app_secrets').insert({ key: 'vapid', value: JSON.stringify(fresh) });
  return error ? JSON.parse((await secret('vapid'))!) : fresh;
}

async function send(userId: string, payload: object, keys: Keys) {
  webpush.setVapidDetails(Deno.env.get('SUPABASE_URL')!, keys.publicKey, keys.privateKey);
  const { data: phones } = await admin.from('hotel_push').select('*').eq('user_id', userId);
  let sent = 0;
  for (const p of phones || []) {
    try {
      await webpush.sendNotification({ endpoint: p.endpoint, keys: { p256dh: p.p256dh, auth: p.auth } }, JSON.stringify(payload), { TTL: 1800, urgency: 'high' });
      sent++;
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await admin.from('hotel_push').delete().eq('endpoint', p.endpoint);
    }
  }
  return sent;
}

async function due() {
  const now = Date.now();
  const { data: rows } = await admin.from('hotel').select('user_id,rings,rung_at');
  let sent = 0;
  for (const r of rows || []) {
    const from = Math.max(new Date(r.rung_at).getTime(), now - 15 * 60000);
    // Claim this minute first, so two runs at once can't ring twice.
    const { data: mine } = await admin.from('hotel').update({ rung_at: new Date(now).toISOString() }).eq('user_id', r.user_id).eq('rung_at', r.rung_at).select('user_id');
    if (!mine?.length) continue;
    const list = (r.rings as Ring[]).filter((x) => x.at > from && x.at <= now);
    if (!list.length) continue;
    const keys = await pushKeys();
    for (const x of list) sent += await send(r.user_id, { title: x.title, body: x.body, tag: x.tag }, keys);
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { kind } = await req.json();
    if (kind === 'due') {
      const want = await secret('cron');
      if (!want || req.headers.get('x-cron') !== want) return json({ error: 'Not allowed' }, 403);
      return json({ sent: await due() });
    }
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ error: 'Not signed in' }, 401);
    const keys = await pushKeys();
    if (kind === 'vapid') return json({ publicKey: keys.publicKey });
    if (kind === 'test') return json({ sent: await send(user.id, { title: 'Ring, ring.', body: 'This is how the hotel will call you.', tag: 'test' }, keys) });
    return json({ error: 'Unknown request' }, 400);
  } catch {
    return json({ error: 'Something went wrong' }, 500);
  }
});
