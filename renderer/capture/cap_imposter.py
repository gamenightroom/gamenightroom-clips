from lib import *
import json
OUT = '/home/claude/cap/out/imposter'; os.makedirs(OUT, exist_ok=True)
man = {}
def snap(pg, key, note=''):
    pg.screenshot(path=f'{OUT}/{key}.png'); cs = [x for x in controls(pg) if x['y'] > 60]
    man[key] = {'note': note, 'controls': cs, 'text': pg.evaluate('document.body.innerText')[:400]}
    print('==', key, '|', ' / '.join(c['text'] for c in cs if c['text'])[:300])
def hold_btn(pg):
    for c in controls(pg):
        if c['tag'] == 'BUTTON' and 'Hold' in c['text']: return c
def press(pg, c, ms, key_hold=None):
    x, y = c['x'] + c['w'] / 2, c['y'] + c['h'] / 2
    pg.mouse.move(x, y); pg.mouse.down(); pg.wait_for_timeout(ms)
    if key_hold: snap(pg, key_hold, 'holding')
    pg.mouse.up()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    c = phone(b, dpr=2); c.add_init_script("try{localStorage.setItem('roomful-player-name','Ashlee')}catch(e){}"); pg = c.new_page()
    pg.goto(BASE + '/imposter'); pg.wait_for_timeout(4500)
    for old, new in [('Player 2', 'Kim'), ('Player 3', 'Leo'), ('Player 4', 'Oliver')]:
        pg.locator(f'button:has-text("{old}")').first.click(); pg.wait_for_timeout(600)
        pg.locator('input').last.fill(new); pg.locator('button:has-text("Done")').last.click(); pg.wait_for_timeout(600)
    snap(pg, '01_lobby')
    pg.locator('button:has-text("One phone")').first.click(); pg.wait_for_timeout(1500); snap(pg, '01b_mode')
    for t in ['Everyone', 'Everyone’s phones']:
        loc = pg.locator(f'button:has-text("{t}")')
        if loc.count(): loc.first.click(); pg.wait_for_timeout(2500); snap(pg, '01c_phones'); break
    pg.goto(BASE + '/imposter'); pg.wait_for_timeout(4000); snap(pg, '01d_lobby_back')
    pg.locator('button:has-text("Start game")').first.click(); pg.wait_for_timeout(2500)
    step = 2
    for i in range(16):
        snap(pg, f'{step:02d}_state'); step += 1
        h = hold_btn(pg)
        if h:
            press(pg, h, 1100, f'{step:02d}_holding'); step += 1
            pg.wait_for_timeout(1300); continue
        nxt = [x for x in controls(pg) if x['tag'] == 'BUTTON' and any(k in x['text'] for k in ['Next player', 'Done', 'Next round', 'Reveal', 'Start'])]
        if nxt and 'Next round' in nxt[0]['text']: snap(pg, f'{step:02d}_final'); break
        if nxt: pg.mouse.click(nxt[0]['x'] + nxt[0]['w'] / 2, nxt[0]['y'] + nxt[0]['h'] / 2); pg.wait_for_timeout(1800); continue
        break
    json.dump(man, open(f'{OUT}/manifest.json', 'w'), indent=1)
    b.close()
