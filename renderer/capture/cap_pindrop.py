from lib import *
import re, json, math
OUT = '/home/claude/cap/out/pindrop'; os.makedirs(OUT, exist_ok=True)
CAL = json.load(open('/tmp/pdcal.json')); PL = json.load(open('/tmp/placesproj.json'))
def scr(name):
    x, y = PL[name]; return x * CAL['s'] + CAL['tx'], y * CAL['s'] + CAL['ty']
man = {}
def snap(pg, key):
    pg.screenshot(path=f'{OUT}/{key}.png'); man[key] = [c for c in controls(pg) if c['y'] > 50]; print('shot', key)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    hc = phone(b, dpr=2); hc.add_init_script("try{localStorage.setItem('roomful-player-name','Ashlee')}catch(e){}"); host = hc.new_page()
    host.goto(BASE + '/?door=night'); host.wait_for_timeout(2000)
    host.locator('button:has-text("Everyone")').first.click(); host.wait_for_timeout(2500)
    code = re.search(r'code=([A-Z]+)', host.url).group(1)
    fr = []
    for n in ['Kim', 'Leo']:
        f = phone(b, dpr=2).new_page(); f.goto(BASE + '/join?code=' + code); f.wait_for_timeout(2000)
        f.locator('input').last.fill(n); f.locator('button:has-text("Join party")').first.click(); f.wait_for_timeout(2500); fr.append(f)
    host.wait_for_timeout(1500)
    host.locator('button:has-text("Pick a game")').first.click(); host.wait_for_timeout(2000)
    host.locator('button:has-text("Play Pin Drop")').first.click(); host.wait_for_timeout(5000)
    snap(host, '00_lobby')
    host.locator('button:has-text("Start game")').first.click(); host.wait_for_timeout(3500)
    txt = host.evaluate('document.body.innerText'); m = re.search(r'NOW BOARDING FOR\s+(.+)', txt, re.I)
    dest = m.group(1).strip() if m else None; print('destination', dest)
    FAMOUS = {'Eiffel Tower','Statue of Liberty','The Pyramids of Giza','Taj Mahal','Machu Picchu','Great Wall of China','Sydney Opera House','The Colosseum','Mount Everest','Christ the Redeemer','Grand Canyon','Burj Khalifa','Mount Fuji','Big Ben','Times Square','Golden Gate Bridge','Bali','Santorini','Hollywood Sign','Stonehenge','Niagara Falls','Leaning Tower of Pisa','Petra','Chichén Itzá','Bora Bora','Las Vegas Strip','The Maldives','Mount Kilimanjaro','Area 51','Loch Ness','Walt Disney World','Disneyland','Mount Rushmore','Hoover Dam','The Louvre','Shibuya Crossing','Great Barrier Reef'}
    if dest not in PL or dest not in FAMOUS: print('SKIP', dest); b.close(); raise SystemExit(2)
    tx, ty = scr(dest)
    snap(host, '01_card'); snap(fr[0], '01_card_kim')
    host.touchscreen.tap(tx + 4, ty - 3); host.wait_for_timeout(700); snap(host, '02_pinned')
    fr[0].touchscreen.tap(tx - 22, ty + 14); fr[1].touchscreen.tap(tx + 38, ty - 30)
    fr[0].wait_for_timeout(600); snap(fr[0], '02_pinned_kim')
    host.locator('button:has-text("Lock in pin")').first.click(); host.wait_for_timeout(900); snap(host, '03_locked')
    fr[0].locator('button:has-text("Lock in pin")').first.click(); fr[1].locator('button:has-text("Lock in pin")').first.click()
    for i, t in enumerate([450, 450, 500, 500, 600, 700, 900, 1000]):
        host.wait_for_timeout(t); snap(host, f'04_reveal_{i}')
    snap(fr[0], '05_reveal_kim')
    json.dump({'dest': dest, 'target': [tx, ty], 'man': man}, open(f'{OUT}/manifest.json', 'w'), indent=1)
    # Just me
    sc = phone(b, dpr=2); sc.add_init_script("try{localStorage.setItem('roomful-player-name','Ashlee')}catch(e){}"); s = sc.new_page()
    s.goto(BASE + '/?door=night&play=solo'); s.wait_for_timeout(2000); s.locator('a:has-text("Play Pin Drop")').first.click(); s.wait_for_timeout(5000); snap(s, '06_solo')
    b.close()
