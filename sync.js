// Keeps a private copy in Supabase and turns on notifications. Everything here is optional:
// with no settings in config.js, or no signal, the app carries on by itself.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { rings } from './rings.js';

export function createSync({ get, adopt, draw, say, esc, btn, dt }) {
  const on = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
  let sb = null, user = null, timer = null, busy = false, pushing = 'unknown', sentAt = 0;
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  const home = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const tell = (m) => { say(m); draw(true); };

  async function start() {
    if (!on) return;
    try {
      const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/+esm');
      sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      user = (await sb.auth.getSession()).data.session?.user || null;
      if (user) { await pull(); await check(); }
      draw(true);
    } catch { /* offline: try again next time it opens */ }
  }

  // On sign-in the saved copy always wins, so a hotel prepared on another phone arrives complete.
  async function pull(first = false) {
    if (!user || busy) return;
    busy = true;
    try {
      const { data, error } = await sb.from('hotel').select('data,saved').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      if (data && (first || Number(data.saved) > get().saved)) { adopt({ ...data.data, saved: Number(data.saved) }); draw(true); }
      busy = false;
      if (!data || get().saved >= Number(data.saved)) await now();
    } catch { /* offline */ } finally { busy = false; }
  }

  const later = () => { if (user) { clearTimeout(timer); timer = setTimeout(now, 900); } };

  async function now() {
    if (!user || busy) return;
    busy = true; clearTimeout(timer);
    try {
      const S = get();
      const { data, error: e1 } = await sb.from('hotel').select('saved').eq('user_id', user.id).maybeSingle();
      if (e1) throw e1;
      if (data && Number(data.saved) > S.saved) { busy = false; return pull(); }
      if (data && Number(data.saved) === S.saved && Date.now() - sentAt < 6 * 36e5) return;
      const saved = S.saved || Date.now();
      const { error } = await sb.from('hotel').upsert({
        user_id: user.id, saved, data: { ...S, sheet: null, toast: null }, rings: rings(S, dt),
      });
      if (error) throw error;
      sentAt = Date.now();
    } catch { /* offline: the next change or opening sends it */ } finally { busy = false; }
  }

  async function signIn(email, password) {
    if (!sb) return tell('No connection. Try again in a moment.');
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return tell('That email and password didn’t match.');
    user = data.user; await pull(true); await check(); tell('Signed in. Everything is backed up.');
  }
  async function signOut() {
    await now();
    try { const s = await (await reg())?.pushManager.getSubscription(); if (s) { await sb.from('hotel_push').delete().eq('endpoint', s.endpoint); await s.unsubscribe(); } } catch { /* nothing to remove */ }
    await sb.auth.signOut(); user = null; pushing = 'unknown'; tell('Signed out. This phone keeps its copy.');
  }

  const reg = () => navigator.serviceWorker?.ready;
  async function check() {
    if (!('PushManager' in window)) { pushing = 'no'; return; }
    pushing = Notification.permission === 'denied' ? 'denied' : (await (await reg()).pushManager.getSubscription()) ? 'on' : 'off';
  }
  async function enable() {
    try {
      if (await Notification.requestPermission() !== 'granted') { pushing = 'denied'; return tell('Notifications are off. You can allow them in the iPhone’s Settings.'); }
      const { data, error } = await sb.functions.invoke('ring', { body: { kind: 'vapid' } });
      if (error) throw error;
      const raw = atob((data.publicKey + '='.repeat((4 - data.publicKey.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
      const r = await reg();
      const s = (await r.pushManager.getSubscription()) || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) });
      const { endpoint, keys } = s.toJSON();
      const { error: e2 } = await sb.from('hotel_push').upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth, user_id: user.id });
      if (e2) throw e2;
      pushing = 'on'; sentAt = 0; await now(); tell('Notifications are on.');
    } catch { tell('That didn’t work. Check the connection and try again.'); }
  }
  async function test() {
    const { data, error } = await sb.functions.invoke('ring', { body: { kind: 'test' } });
    tell(error || !data?.sent ? 'The test didn’t go out. Turn notifications off and on again.' : 'Sent. It should arrive in a few seconds.');
  }

  function card() {
    if (!on) return '<p>For now, reminders ring while the app is open. Notifications start once the private database is connected.</p>';
    if (!user) return `<p>Sign in once on this phone for notifications and a private backup.</p><div class="fld"><label for="em">Email</label><input id="em" type="email" autocomplete="username" autocapitalize="off"></div><div class="fld"><label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password"></div><div style="margin-top:12px">${btn('signin', 'Entrar', 'pill k w')}</div>`;
    const how = pushing === 'on' ? `<p>On. Reminders arrive even when the app is closed.</p><div class="two" style="margin-top:12px">${btn('testpush', 'Send a test')}${btn('signout', 'Sign out')}</div>`
      : pushing === 'denied' ? '<p>They’re blocked. Allow them in the iPhone’s Settings, under Notifications, then Hotel Mamá.</p>'
      : ios && !home ? '<p>First tap Share, then Add to Home Screen, and open the hotel from there.</p>'
      : pushing === 'no' ? '<p>This browser can’t show notifications.</p>'
      : `<p>Let the hotel ring when the app is closed.</p><div style="margin-top:12px">${btn('notif', 'Turn on notifications', 'pill k w')}</div>`;
    return how + `<p class="msg">Signed in as ${esc(user.email)}</p>`;
  }
  return { start, later, now, pull, signIn, signOut, enable, test, card };
}
