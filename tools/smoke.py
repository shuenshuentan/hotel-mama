"""python3 tools/smoke.py [folder for pictures]. Uses the app like a person would and fails on any error."""
import json, sys, pathlib, threading, http.server, functools, datetime as D
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/hotel'); out.mkdir(parents=True, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(root))); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'; errs = []; db = {'row': None}
def server(raw):
    m = json.loads(raw)
    if m['op'] == 'put': db['row'] = m['x']
    return json.dumps(db['row'])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    def phone(cloud=False, when=D.datetime(2027, 1, 5, 7, 30), size=(390, 844)):
        c = b.new_context(viewport={'width': size[0], 'height': size[1]}, has_touch=True, is_mobile=True, service_workers='block', timezone_id='Asia/Hong_Kong')
        g = c.new_page(); g.set_default_timeout(4000); g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: m.type == 'error' and print('console:', m.text))
        g.clock.install(time=when)
        if cloud:
            g.expose_function('__db', server)
            g.route('**/config.js', lambda r: r.fulfill(content_type='text/javascript', body="export const SUPABASE_URL='https://x.supabase.co';export const SUPABASE_ANON_KEY='k';"))
            g.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(content_type='text/javascript', headers={'access-control-allow-origin': '*'}, body=(root/'tools/fake-supabase.js').read_text()))
        g.goto(URL); g.wait_for_selector('#sign'); return g
    T = lambda g, s: g.locator(s).first.inner_text().replace('\n', ' ')
    S = lambda g: json.loads(g.evaluate("localStorage.getItem('hotel-mama-v1')"))
    shots = [0]
    def shot(g, n): g.clock.run_for(600); g.screenshot(path=str(out / f'{n}.png'))
    def ring(g, text):
        g.click('.bell'); g.fill('#msg', text); g.click('[data-a=sort]')
    def ok(c, m): print(('ok   ' if c else 'FAIL ') + m); (c or errs.append(m))
    # first opening and tutorial
    g = phone(); shot(g, '01-welcome')
    g.click('[data-a=next]'); g.click('[data-a=esx]'); g.click('[data-a=sort]'); shot(g, '02-practice'); g.click('[data-a=put]')
    ok(not S(g)['shop'] and '3 of 6' in T(g, '.more'), 'tutorial practice saves nothing')
    g.locator('.acts [data-a=next]').first.click()
    for _ in range(3): g.click('[data-a=next]')
    ok(S(g)['tut'] is None, 'tutorial ends'); shot(g, '03-hoy')
    # settings and names
    g.click('nav [data-v=you]'); shot(g, '04-tu'); g.click('[data-a=settings]'); g.fill('#nm', 'Ana'); g.fill('#nk', 'Max'); shot(g, '05-ajustes'); g.click('.over [data-a=close]')
    ok('Max' in T(g, 'nav'), 'child’s name shows in the menu')
    ring(g, 'dentist for Max Thursday at 4, comprar leche, pagué 45,50 en farmacia, Max said the moon is a biscuit and the scissors are in the kitchen drawer')
    got = [(g.input_value(f'#t{i}'), g.input_value(f'#k{i}')) for i in range(g.locator('.p').count())]; print('    ', got)
    ok([k for _, k in got] == ['sign', 'shop', 'money', 'said', 'place'] and got[0][0] == 'Dentist for Max', 'sorts a messy bilingual note'); shot(g, '06-sorted'); g.click('[data-a=put]')
    ring(g, 'call the bank at 7:40am, leave for swimming at 3:40pm, mark 8A essays at 6pm, take bins out every Tuesday at 8pm, ask the helper to buy fish'); g.click('[data-a=put]')
    ok(S(g)['helper'][0]['t'] == 'Buy fish', 'notes for the helper go on her list')
    # pages
    g.click('nav [data-v=kid]'); shot(g, '07-child'); g.fill('#mdn', 'Syrup'); g.press('#mdn', 'Enter'); ok('Syrup, today at 7:30' in T(g, '.body'), 'medicine time noted')
    g.click('nav [data-v=work]'); g.fill('#pt', '8A essays'); g.fill('#pn', '26'); g.press('#pn', 'Enter'); g.click('[data-a=mark1][data-v="5"]'); g.fill('#cn', '8A'); g.press('#cn', 'Enter'); g.fill('#cl0', 'Page 42'); shot(g, '08-clase')
    g.click('nav [data-v=house]'); g.fill('#sp', 'Bananas'); g.press('#sp', 'Enter'); g.fill('#d0', 'Pasta'); shot(g, '09-casa')
    g.click('.card[data-v=money]'); g.fill('#bg', '2200'); g.press('#bg', 'Tab'); ok('$2,154.50' in T(g, '.body'), 'money adds up'); shot(g, '10-money')
    # a real clock: a reminder rings by itself
    g.click('nav [data-v=today]'); g.clock.run_for(11 * 60000); ok('Call the bank' in T(g, '.over'), 'rings at the right time'); shot(g, '11-ring')
    g.click('[data-a=onit]'); g.click('[data-a=done]')
    # typing is never interrupted or lost
    g.click('.bell'); g.fill('#msg', 'half a thought'); g.clock.run_for(3 * 60000); ok(g.input_value('#msg') == 'half a thought', 'typing survives the clock'); g.click('.over [data-a=close]')
    # edit
    g.click('.more[data-a=all]'); g.locator('.over .open', has_text='bins').click(); g.fill('#e_h', '21:15'); shot(g, '12-edit'); g.click('[data-a=saveit]')
    ok(any(i['title'] == 'Take bins out' and i['time'] == 1275 and i['rep'] == 'weekly' for i in S(g)['items']), 'a reminder can be changed')
    # closed until after 5, then until two days later
    g.reload(); g.wait_for_selector('nav'); ok(S(g)['classes'] == [['8A', 'Page 42']], 'everything is still there after closing')
    g.clock.set_system_time(D.datetime(2027, 1, 5, 18, 0)); g.clock.run_for(6000); s = S(g)
    ok(s['closed'] and [i['day'] for i in s['items'] if i.get('work')] == [1], 'work moves to tomorrow at 5')
    g.clock.set_system_time(D.datetime(2027, 1, 7, 7, 0)); g.reload(); g.wait_for_selector('nav'); s = S(g)
    ok(s['date'] == '2027-01-07' and any(i['title'] == 'Dentist for Max' and i['day'] == 0 for i in s['items']), 'catches up after two days closed')
    ok(sum(i.get('cid') == 'lunch' and not i['done'] for i in s['items']) == 1, 'self-care does not pile up'); shot(g, '13-two-days-later')
    # self care and rough day
    g.click('nav [data-v=you]'); g.click('[data-a=rough]'); ok('moved to tomorrow' in T(g, '.toast'), 'Hoy no puedo'); g.click('[data-a=undo]')
    g.locator('.toast').count() and g.click('.toast'); g.click('[data-a=hush]'); shot(g, '14-no-molestar'); g.click('[data-a=open]')
    # prepare on one phone, open on another
    a = phone(True); a.click('[data-a=endtut]'); a.click('nav [data-v=you]'); a.click('[data-a=settings]'); a.fill('#nm', 'Ana'); a.fill('#em', 'a@example.com'); a.fill('#pw', 'wrong'); a.click('[data-a=signin]'); ok('didn’t match' in T(a, '.toast'), 'wrong password is refused')
    a.fill('#em', 'a@example.com'); a.fill('#pw', 'right'); a.click('[data-a=signin]'); a.wait_for_timeout(300); a.click('.over [data-a=close]'); ring(a, 'pick up the cake at 5pm'); a.click('[data-a=put]'); a.clock.run_for(2000); a.wait_for_timeout(300)
    ok(db['row'] and any(r['body'] == 'Pick up the cake' for r in db['row']['rings']), 'reminders reach the server'); ok(db['row']['data']['sheet'] is None, 'no half-open pages are stored')
    z = phone(True); z.click('[data-a=next]'); z.click('[data-a=endtut]'); z.click('nav [data-v=you]'); z.click('[data-a=settings]'); z.fill('#em', 'a@example.com'); z.fill('#pw', 'right'); z.click('[data-a=signin]'); z.wait_for_timeout(400)
    ok(any(i['title'] == 'Pick up the cake' for i in S(z)['items']) and S(z)['names']['me'] == 'Ana', 'her phone gets what was prepared'); shot(z, '15-signed-in')
    # little notes
    n = phone(); n.click('[data-a=endtut]')
    for _ in range(9):
        if n.locator('[data-a=done]').count(): n.click('[data-a=done]'); n.clock.run_for(400)
    n.click('nav [data-v=you]'); n.click('[data-a=settings]')
    for _ in range(5): n.click('[data-a=knock]')
    n.fill('#pn1', 'Hola <b>tú</b>'); n.click('.over [data-a=close]'); n.click('nav [data-v=today]'); shot(n, '18-note')
    ok('Hola <b>tú</b>' in T(n, '#her .n'), 'the finished sign shows the note')
    # special deliveries: only with a name, about once a week, never ringing, gone if missed
    v = phone(); v.click('[data-a=endtut]'); v.click('nav [data-v=you]'); v.click('[data-a=settings]')
    for _ in range(5): v.click('[data-a=knock]')
    v.click('[data-a=lovenow]'); ok(not any(i.get('love') for i in S(v)['items']), 'no name, no delivery')
    v.fill('#lf', 'Pat'); shot(v, '19-notes-page'); v.click('[data-a=lovenow]'); shot(v, '20-delivery')
    ok('Give Pat some love' in T(v, '#sign'), 'a delivery can be tried at once')
    seen = []; ringing = 0
    for d in range(6, 41):
        v.clock.set_fixed_time(D.datetime(2027, 1, 5, 8, 0) + D.timedelta(days=d - 5)); v.reload(); v.wait_for_selector('#sign')
        l = [i for i in S(v)['items'] if i.get('love')]
        if l: seen.append(d); ringing += any(i['ringAt'] is not None or i['ring'] for i in l)
    print('     days with a delivery:', seen); ok(4 <= len(seen) <= 10 and seen[0] == 7 and not ringing and all(b - a >= 4 for a, b in zip(seen, seen[1:])), 'deliveries come about once a week and never ring')
    # hold Ring and talk, with a stand-in for the phone's speech recognition
    def talker(mode):
        c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, service_workers='block', timezone_id='Asia/Hong_Kong', locale='es-ES')
        g = c.new_page(); g.set_default_timeout(4000); g.on('pageerror', lambda e: errs.append(str(e)))
        g.add_init_script("window.MODE='" + mode + "';" + '''window.STARTS=0;window.SpeechRecognition=window.webkitSpeechRecognition=class{start(){STARTS++;const n=STARTS;window.R=this;if(MODE==='crash')return;setTimeout(()=>{
          if(MODE==='no'||(MODE==='tap'&&n===1)){this.onerror({error:'not-allowed'});this.onend();return}
          this.onstart();setTimeout(()=>this.onresult&&this.onresult({results:[[{transcript:'comprar leche'}],[{transcript:'y llamar al banco mañana a las 4'}]]}),100)},30)}
          stop(){setTimeout(()=>this.onend(),50)}abort(){}};''')
        g.goto(URL); g.wait_for_selector('#sign'); g.click('[data-a=endtut]'); return g
    def press(g, ms):
        x = g.locator('.bell').bounding_box(); g.mouse.move(x['x'] + 30, x['y'] + 30); g.mouse.down(); g.wait_for_timeout(ms)
    h = talker('ok'); press(h, 700); h.screenshot(path=str(out / '21-listening.png')); ok('leche' in T(h, '#live') and h.evaluate('R.lang') == 'es-ES', 'words appear while holding')
    h.mouse.up(); h.wait_for_selector('#t0'); h.wait_for_timeout(300); ok(h.locator('.p').count() == 2 and not h.locator('#hear').count(), 'letting go sorts it'); h.screenshot(path=str(out / '22-heard.png')); h.click('[data-a=put]')
    h.wait_for_timeout(800); h.click('.bell'); h.screenshot(path=str(out / '23-ring-page.png')); ok(h.locator('#msg').count() == 1, 'a quick tap still opens typing')
    h.click('[data-a=lang][data-v=en]'); h.fill('#msg', 'call the bank at 7pm,'); h.click('[data-a=talk]'); h.wait_for_timeout(300); ok(h.evaluate('R.lang') == 'en-US' and 'bank' in T(h, '#live'), 'talking adds to what was typed'); h.screenshot(path=str(out / '24-hands-free.png')); h.click('[data-a=hearok]'); h.wait_for_selector('#t0')
    h = talker('tap'); press(h, 600); ok('then talk' in T(h, '#hear'), 'a refused hold says what to do'); h.mouse.up(); h.wait_for_timeout(300); ok('leche' in T(h, '#live'), 'and listens after letting go'); h.click('[data-a=hearok]'); h.wait_for_selector('#t0')
    h = talker('no'); press(h, 500); h.mouse.up(); h.wait_for_selector('#msg'); ok('keyboard' in T(h, '.toast'), 'a phone that refuses ends at typing')
    h = talker('crash'); press(h, 500); h.reload(); h.wait_for_selector('#sign'); press(h, 600); h.mouse.up(); ok(not h.locator('#hear').count() and h.locator('#msg').count() == 1, 'if listening ever closes the app, it isn’t tried again')
    # a self-care reminder added in an update reaches a hotel that was already in use, once, and stays off if turned off
    k = phone(); k.click('[data-a=endtut]')
    k.evaluate("()=>{const K='hotel-mama-v1',s=JSON.parse(localStorage.getItem(K));s.items=s.items.filter(i=>i.cid!=='charge');delete s.care.charge;s.shop=[{id:1,t:'Kept',d:false}];window.__s=JSON.stringify(s);Storage.prototype.setItem=()=>{};localStorage[K]=window.__s}")
    k.reload(); k.wait_for_selector('#sign'); k.reload(); k.wait_for_selector('#sign'); c = [i for i in S(k)['items'] if i.get('cid') == 'charge']
    ok(len(c) == 1 and c[0]['ringAt'] == 1290 and S(k)['care']['charge'] and S(k)['shop'][0]['t'] == 'Kept', 'the phone-charging reminder joins an older hotel once')
    k.click('nav [data-v=you]'); shot(k, '25-tu'); k.click('[data-a=care][data-v=charge]'); k.reload(); k.wait_for_selector('#sign,nav'); ok(not any(i.get('cid') == 'charge' for i in S(k)['items']), 'and stays off once turned off')
    # small phone, and nothing wider than the screen
    q = phone(size=(320, 568)); shot(q, '16-small'); q.click('[data-a=next]'); shot(q, '17-small-two'); q.click('[data-a=endtut]')
    for t in ('today', 'kid', 'work', 'house', 'you'):
        q.click(f'nav [data-v={t}]'); w = q.evaluate("Math.max(document.documentElement.scrollWidth,...[...document.querySelectorAll('.body')].map(x=>x.scrollWidth))"); w > 320 and errs.append(f'{t} is {w}px wide')
    b.close()
print('errors:', errs or 'none'); sys.exit(bool(errs))
