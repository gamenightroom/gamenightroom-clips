from lib import *
import re, json
OUT = '/home/claude/cap/out/party'; os.makedirs(OUT, exist_ok=True)
man = {}
def named(ctx, name): ctx.add_init_script(f"try{{localStorage.setItem('roomful-player-name','{name}')}}catch(e){{}}")
def box(page, loc):
    b = page.locator(loc).first.bounding_box(); return [round(b['x']), round(b['y']), round(b['width']), round(b['height'])] if b else None
def snap(page, key, **boxes):
    page.screenshot(path=f'{OUT}/{key}.png'); man[key] = {k: v for k, v in boxes.items()}; print('shot', key, boxes)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    hc = phone(b, dpr=2); named(hc, 'Ashlee'); host = hc.new_page()
    host.goto(BASE + '/?door=night'); host.wait_for_timeout(2500)
    snap(host, 'choose', everyone=box(host, 'button:has-text("Everyone")'), one=box(host, 'button:has-text("One phone")'), solo=box(host, 'button:has-text("Just me")'), join=box(host, 'a:has-text("Join a party")'))
    host.locator('button:has-text("Everyone")').first.click(); host.wait_for_timeout(3000)
    code = re.search(r'code=([A-Z]+)', host.url).group(1)
    snap(host, 'board_alone', invite=box(host, 'button:has-text("Invite friends")'), pick=box(host, 'button:has-text("Pick a game")'), qr=box(host, 'button:has-text("Show QR")'))
    friends = []
    for name in ['Kim', 'Leo']:
        fc = phone(b, dpr=2); named(fc, ''); f = fc.new_page(); friends.append(f)
        f.goto(BASE + '/join?code=' + code); f.wait_for_timeout(2500)
        f.locator('input').last.fill(name); f.wait_for_timeout(400)
        snap(f, f'join_{name}', joinbtn=box(f, 'button:has-text("Join party")'), field=box(f, 'input >> nth=-1'))
        f.locator('button:has-text("Join party")').first.click(); f.wait_for_timeout(3500)
        snap(f, f'friend_{name}_in')
        host.wait_for_timeout(2500)
        snap(host, f'board_after_{name}', pick=box(host, 'button:has-text("Pick a game")'))
    host.locator('button:has-text("Pick a game")').first.click(); host.wait_for_timeout(2500)
    snap(host, 'pick_open')
    snap(host, 'pick_pin', play=box(host, 'button:has-text("Play Pin Drop")'))
    host.locator('button:has-text("Play Pin Drop")').first.click()
    for i, t in enumerate([400, 600, 800, 1000, 1500, 2500]):
        host.wait_for_timeout(t); snap(host, f'play_host_{i}')
    snap(friends[0], 'play_kim_end')
    print([c for c in controls(host)])
    json.dump({'code': code, 'shots': man}, open(f'{OUT}/manifest.json', 'w'), indent=1)
    input_ok = True
    b.close()
