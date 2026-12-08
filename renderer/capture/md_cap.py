# Mic Drop capture (4 players, no timer) with a file handshake per writing round, then scripted votes.
from lib import *
import re, sys, json, time
OUT='/home/claude/cap/out/md/run'; os.makedirs(OUT, exist_ok=True)
for fn in os.listdir(OUT): os.remove(os.path.join(OUT, fn))
HS='/home/claude/cap/out/md'
for f in os.listdir(HS):
    if f.endswith('.json') or f=='state.txt': os.remove(f'{HS}/{f}')
seq=[0]
def snap(pg, tag):
    seq[0]+=1; fn=f'{seq[0]:03d}_{tag}.png'; pg.screenshot(path=f'{OUT}/{fn}'); return fn
def burst(pg, tag, n, gap):
    for i in range(n): snap(pg, f'{tag}{i:02d}'); pg.wait_for_timeout(gap)
def txt(pg): return pg.evaluate('document.body.innerText')
def state(s): open(f'{HS}/state.txt','a').write(s+'\n'); print(s, flush=True)
def waitfile(name, t=1800):
    for _ in range(t*2):
        if os.path.exists(f'{HS}/{name}'): time.sleep(0.3); return json.load(open(f'{HS}/{name}'))
        time.sleep(0.5)
    raise SystemExit('timeout '+name)
def vis(pg, sel):
    l=pg.locator(sel)
    for k in range(l.count()):
        e=l.nth(k)
        if e.is_visible() and e.is_enabled(): return e
    return None
def prompt_of(pg):
    t=txt(pg); m=re.search(r'ANSWER \d OF \d\n(?:[\d:]+\n)?(?:\+30s\n)?(.+)', t)
    return m.group(1).strip() if m else t[:200]
NAMES=['Ashlee','Kim','Leo','Oliver']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    hc = phone(b, w=402, h=820, dpr=2); hc.add_init_script("try{localStorage.setItem('roomful-player-name','Ashlee')}catch(e){}"); host = hc.new_page()
    host.goto(BASE + '/?door=night'); host.wait_for_timeout(2500)
    host.locator('button:has-text("Everyone")').first.click(); host.wait_for_timeout(2500)
    code = re.search(r'code=([A-Z]+)', host.url).group(1)
    pages={'Ashlee':host}
    for nm in NAMES[1:]:
        g = phone(b, w=402, h=820, dpr=2).new_page(); g.goto(BASE + '/join?code=' + code); g.wait_for_timeout(2000)
        g.locator('input').last.fill(nm); g.locator('button:has-text("Join party")').first.click(); g.wait_for_timeout(2500); pages[nm]=g
    host.wait_for_timeout(1500)
    host.locator('button:has-text("Pick a game")').first.click(); host.wait_for_timeout(2000)
    host.locator('button[aria-label^="Mic Drop"]').first.click(); host.wait_for_timeout(1500)
    host.locator('button:has-text("Play Mic Drop")').first.click(); host.wait_for_timeout(6000)
    snap(host,'lobby')
    host.locator('button:has-text("Edit")').first.click(); host.wait_for_timeout(1000)
    for _ in range(3): host.mouse.click(267, 643); host.wait_for_timeout(350)
    state('timer: ' + re.sub(r'\s+',' ', txt(host)[-160:]))
    vis(host,'button:has-text("Done")').click(); host.wait_for_timeout(800)
    snap(host,'lobby2')
    host.locator('button:has-text("Start game")').first.click()
    burst(host,'intro',12,200)
    host.wait_for_timeout(2000)
    allans=[]
    for r in range(3):
        for nm,pg in pages.items(): snap(pg, f'w{r}_{nm}')
        json.dump({nm: prompt_of(pg) for nm,pg in pages.items()}, open(f'{HS}/round{r}.json','w'), indent=1)
        state(f'ROUND{r}_READY')
        ans = waitfile(f'answers{r}.json')
        for nm,pg in pages.items():
            a = ans[nm]; inp = vis(pg, 'input'); inp.click(); inp.type(a, delay=30); pg.wait_for_timeout(250)
            snap(pg, f'typed{r}_{nm}')
            before = txt(pg)[:40]
            pg.keyboard.press('Enter'); pg.wait_for_timeout(700)
            if txt(pg)[:40] == before and 'Your answer' in txt(pg):
                pg.evaluate('document.activeElement && document.activeElement.blur()'); pg.wait_for_timeout(500)
                e = vis(pg,'button:has-text("Lock in")')
                if e: e.click(); pg.wait_for_timeout(900)
            state(f'{nm} r{r}: ' + txt(pg)[:30].replace(chr(10),' '))
            allans.append(a)
    host.wait_for_timeout(1500)
    for nm,pg in pages.items(): snap(pg, f'waiting_{nm}')
    state('WRITTEN')
    votes = waitfile('votes.json')['winners']
    host.wait_for_timeout(1000)
    for fi in range(6):
        # wait until some page offers a vote
        voter=None
        for _ in range(80):
            for nm,pg in pages.items():
                for w in votes:
                    if vis(pg, f'button:has-text("{w}")'): voter=nm; break
                if voter: break
            if voter: break
            host.wait_for_timeout(250)
        for nm,pg in pages.items(): snap(pg, f'fo{fi}_{nm}')
        json.dump({nm: txt(pg) for nm,pg in pages.items()}, open(f'{HS}/fo{fi}.json','w'), indent=1)
        for nm,pg in pages.items():
            for w in votes:
                e = vis(pg, f'button:has-text("{w}")')
                if e:
                    e.click(); pg.wait_for_timeout(350); snap(pg, f'fo{fi}_{nm}_picked')
                    v = vis(pg, 'button:text-is("Vote")') or vis(pg, 'button:has-text("Vote")')
                    if v: v.click()
                    break
        burst(host, f'rev{fi}_', 36, 110)
        state(f'FO{fi}_DONE voter={voter}')
        host.wait_for_timeout(2500)
    burst(host,'end',12,300)
    for nm,pg in pages.items(): snap(pg, f'final_{nm}')
    state('ALL_DONE')
