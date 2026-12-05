from lib import *
import json
OUT = '/home/claude/cap/out/doors'; os.makedirs(OUT, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for door in ['one', 'solo']:
        c = phone(b, dpr=2); c.add_init_script("try{localStorage.setItem('roomful-player-name','Ashlee')}catch(e){}"); pg = c.new_page()
        pg.goto(BASE + '/?door=night'); pg.wait_for_timeout(2000)
        pg.locator('button:has-text("%s")' % ('One phone' if door == 'one' else 'Just me')).first.click(); pg.wait_for_timeout(2500)
        pg.screenshot(path=f'{OUT}/{door}.png'); print(door, pg.url); print([x for x in controls(pg) if x['y'] > 400])
    b.close()
