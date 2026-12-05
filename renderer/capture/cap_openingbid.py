from lib import *
import re, json
OUT = '/home/claude/cap/out/openingbid'; os.makedirs(OUT, exist_ok=True)
man = {}
def snap(pg, key):
    pg.screenshot(path=f'{OUT}/{key}.png'); man[key] = {'c': [c for c in controls(pg) if c['y'] > 50], 'text': pg.evaluate('document.body.innerText')[:800]}; print('shot', key)
def btn(pg, prefix):
    l = pg.locator(f'button:has-text("{prefix}")')
    for i in range(l.count()):
        if l.nth(i).is_visible() and l.nth(i).is_enabled(): return l.nth(i)
    return None
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    hc = phone(b, dpr=2); hc.add_init_script("try{localStorage.setItem('roomful-player-name','Ashlee')}catch(e){}"); host = hc.new_page()
    host.goto(BASE + '/?door=night'); host.wait_for_timeout(2000)
    host.locator('button:has-text("Everyone")').first.click(); host.wait_for_timeout(2500)
    code = re.search(r'code=([A-Z]+)', host.url).group(1)
    kim = leo = None
    for n in ['Kim', 'Leo']:
        f = phone(b, dpr=2).new_page(); f.goto(BASE + '/join?code=' + code); f.wait_for_timeout(2000)
        f.locator('input').last.fill(n); f.locator('button:has-text("Join party")').first.click(); f.wait_for_timeout(2500)
        if n == 'Kim': kim = f
        else: leo = f
    host.wait_for_timeout(1500)
    host.locator('button:has-text("Pick a game")').first.click(); host.wait_for_timeout(2000)
    host.locator('button[aria-label^="Opening Bid"]').first.click(); host.wait_for_timeout(1200)
    snap(host, '00_pick')
    host.locator('button:has-text("Play Opening Bid")').first.click(); host.wait_for_timeout(5000)
    snap(host, '01_lobby')
    host.locator('button:has-text("Start game")').first.click(); host.wait_for_timeout(3500)
    snap(host, '02_lot'); snap(kim, '02_lot_kim')
    if not btn(host, 'Bid $1'): print('SKIP not first'); b.close(); raise SystemExit(2)
    btn(host, 'Bid $1').click(); host.wait_for_timeout(1200)
    snap(host, '03_ash_bid')
    def live():
        for pg in [kim, leo]:
            if btn(pg, 'Bid $'): return pg
    p2 = live(); p3 = leo if p2 is kim else kim; print('order Ashlee', 'Kim' if p2 is kim else 'Leo')
    snap(p2, '03_p2_turn')
    btn(p2, 'Bid $2').click(); p2.wait_for_timeout(1200)
    snap(host, '04_p2_bid'); snap(p3, '04_p3_turn')
    btn(p3, 'Pass').click(); p3.wait_for_timeout(1200)
    snap(host, '05_ash_turn')
    btn(host, 'Custom').click(); host.wait_for_timeout(900)
    snap(host, '06_custom')
    host.locator('button:has-text("Bid $5")').last.click(); host.wait_for_timeout(1000)
    snap(host, '07_ash_bid5'); snap(p2, '07_p2_view')
    btn(p2, 'Pass').click()
    for i in range(14): host.wait_for_timeout(220); snap(host, f'08_sold_{i:02d}')
    host.wait_for_timeout(2000); snap(host, '09_lot2')
    # fast-play the rest
    pages = [host, kim, leo]
    for step in range(200):
        txt = host.evaluate('document.body.innerText')
        if 'Lot' not in txt and step > 3: break
        acted = False
        for pg in pages:
            x = btn(pg, 'Pass')
            if x and 'to pass' not in (x.inner_text() or ''): x.click(); acted = True; break
            x = btn(pg, 'Bid $1')
            if x: x.click(); acted = True; break
        host.wait_for_timeout(700 if acted else 900)
        if step % 6 == 0: print(step, txt.replace('\n', ' | ')[:120])
    host.wait_for_timeout(2500); snap(host, '10_vote'); snap(kim, '10_vote_kim')
    def vote(pg, who, tag):
        pg.locator(f'button:has-text("{who}")').first.click(); pg.wait_for_timeout(700); snap(pg, tag + '_sel')
        x = [c for c in controls(pg) if c['y'] > 560 and c['tag'] == 'BUTTON']; print(tag, x)
        pg.mouse.click(x[-1]['x'] + x[-1]['w'] / 2, x[-1]['y'] + x[-1]['h'] / 2); pg.wait_for_timeout(1000); snap(pg, tag + '_done')
    vote(kim, 'Ashlee', '11_kim'); vote(leo, 'Ashlee', '11_leo'); vote(host, 'Kim', '11_ash')
    for i in range(24): host.wait_for_timeout(400); snap(host, f'12_rev_{i:02d}')
    host.wait_for_timeout(3000); snap(host, '13_final'); snap(kim, '13_final_kim')
    json.dump(man, open(f'{OUT}/manifest.json', 'w'), indent=1)
    b.close()
