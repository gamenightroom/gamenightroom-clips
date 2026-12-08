# Paint Chip on one phone (Ashlee + Kim), 3 rounds, captured at 1080 px wide in K× slow motion (client-side game, so every
# timer slows together). Ashlee aims close on rounds 1 and 3, Kim on round 2. Output: frames/ + log.json (page-time stamps).
import asyncio, re, json, time, colorsys, base64, os, sys
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8787'
UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
OUT = sys.argv[1]; FR = OUT + '/frames'; os.makedirs(FR, exist_ok=True)
DPR = 1080 / 402; K = 3
SLOW = '''(()=>{const K=%d;const st=window.setTimeout.bind(window),si=window.setInterval.bind(window),raf=window.requestAnimationFrame.bind(window);const pn=performance.now.bind(performance);const t0=pn();const d0=Date.now();const DN=Date.now;performance.now=()=>t0+(pn()-t0)/K;Date.now=()=>d0+(DN()-d0)/K;window.setTimeout=(f,d,...a)=>st(f,(d||0)*K,...a);window.setInterval=(f,d,...a)=>si(f,(d||0)*K,...a);window.requestAnimationFrame=(cb)=>raf(ts=>cb(t0+(ts-t0)/K));})();''' % K
DECKS = json.load(open('/home/claude/site/src/GameNightRoom-v252/source/content/paint-chip-decks.json'))['decks']
BYTHING = {it['thing'].lower(): it for dk in DECKS for it in dk['items']}
HUE = (167.5, 376.5, 473); PAD = (166.5, 377.5, 247.5, 444)
def hsv(hexs):
    r, g, b = (int(hexs[i:i + 2], 16) / 255 for i in (1, 3, 5)); return colorsys.rgb_to_hsv(r, g, b)
def pos(h, s, v):
    h %= 1; s = max(0.02, min(0.98, s)); v = max(0.04, min(0.98, v))
    return HUE[0] + (HUE[1] - HUE[0]) * min(0.995, h), PAD[0] + (PAD[1] - PAD[0]) * s, PAD[2] + (PAD[3] - PAD[2]) * (1 - v)
log, frames = [], []; T0 = [0]
def now(): return round((time.time() - T0[0]) / K, 4)
def mark(k): log.append([k, now()]); print(k, log[-1][1], flush=True)
async def wait(pg, ms): await pg.wait_for_timeout(ms * K)  # page-time milliseconds
async def drag_pick(pg, h, s, v, n):
    hx, px, py = pos(h, s, v)
    await pg.mouse.move(HUE[0] + 60, HUE[2]); await pg.mouse.down(); await pg.mouse.move(hx, HUE[2], steps=n); await pg.mouse.up(); await wait(pg, 220)
    sx, sy = PAD[0] + 105, PAD[2] + 100
    await pg.mouse.move(sx, sy); await pg.mouse.down(); await pg.mouse.move((sx + px) / 2 + 18, (sy + py) / 2 - 14, steps=n); await pg.mouse.move(px, py, steps=n); await pg.mouse.up(); await wait(pg, 200)
async def click_any(pg, labels, timeout=20000):
    t = time.time()
    while time.time() - t < timeout / 1000 * K:
        for lab in labels:
            loc = pg.locator(f'button:has-text("{lab}")')
            if await loc.count() and await loc.first.is_visible(): await loc.first.click(); return lab
        await pg.wait_for_timeout(150)
    raise RuntimeError('none of ' + str(labels))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        c = await b.new_context(viewport={'width': 402, 'height': 820}, device_scale_factor=DPR, is_mobile=True, has_touch=True, user_agent=UA)
        await c.add_init_script("try{localStorage.setItem('roomful-player-name','Ashlee')}catch(e){}"); pg = await c.new_page()
        await pg.goto(BASE + '/paint-chip'); await pg.wait_for_timeout(3500)
        for lab in ['Got it', 'Close']:
            loc = pg.locator(f'button:has-text("{lab}")')
            if await loc.count() and await loc.first.is_visible(): await loc.first.click(); await pg.wait_for_timeout(600)
        await pg.locator('button:has-text("Add")').first.click(); await pg.wait_for_timeout(700)
        await pg.get_by_role('button', name='Player 2').first.click(); await pg.wait_for_timeout(700)
        await pg.locator('input').last.fill('Kim'); await pg.locator('input').last.press('Enter'); await pg.wait_for_timeout(700)
        cdp = await c.new_cdp_session(pg)
        await cdp.send('Animation.enable'); await cdp.send('Animation.setPlaybackRate', {'playbackRate': 1 / K}); await pg.evaluate(SLOW)
        running = [True]
        async def grab():
            while running[0]:
                r = await cdp.send('Page.captureScreenshot', {'format': 'jpeg', 'quality': 92, 'optimizeForSpeed': True, 'clip': {'x': 0, 'y': 0, 'width': 402, 'height': 820, 'scale': DPR}})
                fn = f'{FR}/{len(frames):05d}.jpg'
                with open(fn, 'wb') as fh: fh.write(base64.b64decode(r['data']))
                frames.append([fn, now()])
        T0[0] = time.time(); task = asyncio.ensure_future(grab())
        mark('lobby'); await wait(pg, 700)
        await pg.locator('button:has-text("Start game")').first.click(); mark('start')
        rounds = []
        for r in range(3):
            good = (r % 2 == 0)
            await click_any(pg, ['I’m Ashlee', "I'm Ashlee"]); await pg.wait_for_selector('button:has-text("Lock in color")', timeout=30000 * K); await wait(pg, 500)
            txt = await pg.evaluate('document.body.innerText'); m = re.search(r'WHAT COLOR IS\s*\n\s*(.+)', txt, re.I)
            thing = m.group(1).strip() if m else '?'; it = BYTHING.get(thing.lower()); mark(f'r{r}_ashlee')
            h, s, v = hsv(it['hex']) if it else (0, 0.8, 0.8)
            a = (h + 0.008, s * 0.96, v * 0.97) if good else (h + 0.035, s * 0.82, min(1, v * 1.1))
            k = (h - 0.07, s * 0.7, v * 0.8) if good else (h - 0.004, s * 0.98, v * 0.98)
            await wait(pg, 600); await drag_pick(pg, *a, 36); await wait(pg, 400)
            await pg.locator('button:has-text("Lock in color")').first.click(); mark(f'r{r}_alock'); await wait(pg, 700)
            await click_any(pg, ['I’m Kim', "I'm Kim"]); await pg.wait_for_selector('button:has-text("Lock in color")', timeout=30000 * K); await wait(pg, 400); mark(f'r{r}_kim')
            await drag_pick(pg, *k, 18); await wait(pg, 300)
            await pg.locator('button:has-text("Lock in color")').first.click(); mark(f'r{r}_klock')
            await pg.wait_for_selector('button:has-text("Scores")', timeout=30000 * K); mark(f'r{r}_scored'); await wait(pg, 2200)
            rounds.append({'thing': thing, 'hex': it['hex'] if it else None, 'name': it['color'] if it else None, 'ashlee_wins': good})
            lab = await click_any(pg, ['Next round', 'See results']); mark(f'r{r}_next')
        await wait(pg, 5000); mark('end')
        running[0] = False; await task
        print((await pg.evaluate('document.body.innerText'))[:300])
        await b.close()
        json.dump({'K': K, 'log': log, 'rounds': rounds, 'frames': frames}, open(OUT + '/log.json', 'w'), indent=1); print('frames', len(frames))
asyncio.run(main())
