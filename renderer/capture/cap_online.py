from lib import *
OUT = '/home/claude/cap/out/doors'
JS = r'''() => {
  const solo = [...document.querySelectorAll('button')].find(b => b.innerText.includes('Just me'));
  const join = [...document.querySelectorAll('a')].find(a => a.innerText.includes('Join a party'));
  const card = solo.cloneNode(true);
  const texts = [...card.querySelectorAll('*')].filter(e => e.children.length === 0 && e.textContent.trim());
  const title = texts.find(e => e.textContent.trim() === 'Just me'), sub = texts.find(e => e.textContent.includes('on your own'));
  title.textContent = 'Online';
  const pill = document.createElement('span'); pill.textContent = 'COMING SOON';
  Object.assign(pill.style, {marginLeft: '8px', fontSize: '10px', letterSpacing: '0.08em', fontWeight: '900', color: '#3A2405', background: '#E9C46A', borderRadius: '8px', padding: '3px 7px', verticalAlign: '3px'});
  title.appendChild(pill);
  sub.textContent = 'Play with people anywhere.';
  card.style.borderStyle = 'dashed'; card.style.borderColor = 'rgba(233,196,106,0.75)';
  const art = card.querySelector('svg, img');
  if (art) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); g.setAttribute('viewBox', '0 0 100 80'); const ar = art.getBoundingClientRect(); g.setAttribute('width', Math.min(ar.width, 84)); g.setAttribute('height', Math.min(ar.height, 66));
    g.innerHTML = '<g fill="none" stroke="#F6E9D7" stroke-opacity="0.75" stroke-width="2.2"><circle cx="50" cy="44" r="24"/><ellipse cx="50" cy="44" rx="10" ry="24"/><path d="M26 44H74M30 31H70M30 57H70"/></g><path d="M14 26 Q50 -4 86 26" fill="none" stroke="#E9C46A" stroke-width="2.2" stroke-dasharray="3 4"/><circle cx="14" cy="28" r="8" fill="#FE6DA4"/><path d="M86 18 L94 28 L86 38 L78 28 Z" fill="#49A0FF"/>';
    art.replaceWith(g); }
  solo.after(card); card.style.transform = 'translateY(117px)';
  if (join) join.style.visibility = 'hidden';
  const r = card.getBoundingClientRect(); return [r.x, r.y, r.width, r.height];
}'''
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    c = phone(b, dpr=2); pg = c.new_page(); pg.goto(BASE + '/?door=night'); pg.wait_for_timeout(2500)
    print(pg.evaluate(JS)); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{OUT}/choose_online.png')
    b.close()
