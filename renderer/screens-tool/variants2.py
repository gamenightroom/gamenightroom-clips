import re
from shoot import shoot, HERE
B = str(HERE / 'boards') + '/'; S = str(HERE / 'shots') + '/'
# the party board with two people (Leo not in yet)
t3 = open(B + 'LB5_Three.html').read()
a = t3.index('<path d="M59 343.8 L75.9 375.2'); b = t3.index('<text x="44" y="412"')
E_two = [(t3[a:b], '')]
# Who's playing with a fourth door: Online, coming soon (replaces Join a party in this teaser)
ch = open(B + 'GO_Choose.html').read()
band = '<div style="position: absolute; left: 0; top: 509px; width: 402px; height: 151px; background: #111813"></div>'
j0 = ch.index('<div style="position: absolute; left: 16px; top: 523px;'); j1 = ch.index('</div>', ch.index('Join a party', j0)) + len('</div>')
door = ('<button style="position: absolute; left: 16px; width: 370px; height: 102px; box-sizing: border-box; border-radius: 20px; background: #1F2B25; '
        'border: 1.5px dashed rgba(233,196,106,0.75); box-shadow: 0 3px 0 #0E1511; padding: 0 16px 0 128px; display: flex; flex-direction: column; justify-content: center; '
        'align-items: flex-start; text-align: left; font-family: \'Figtree\', sans-serif; color: #F6E9D7; top: 502px">'
        '<span style="display: flex; align-items: center; gap: 8px"><span style="font-size: 20px; line-height: 25px; font-weight: 800">Online</span>'
        '<span style="font-size: 10px; letter-spacing: 0.08em; font-weight: 900; color: #3A2405; background: #E9C46A; border-radius: 8px; padding: 3px 7px">COMING SOON</span></span>'
        '<span style="margin-top: 4px; font-size: 13.5px; line-height: 18px; font-weight: 600; color: #CBBBA8">Play with people anywhere.</span></button>'
        '<svg width="402" height="660" viewBox="0 0 402 660" style="position: absolute; left: 0; top: 0; pointer-events: none">'
        '<g fill="none" stroke="#F6E9D7" stroke-opacity="0.7" stroke-width="1.6"><circle cx="80" cy="553" r="25"/><ellipse cx="80" cy="553" rx="11" ry="25"/>'
        '<path d="M55 553 H105 M59 540 H101 M59 566 H101"/></g>'
        '<path d="M40 534 Q80 500 120 534" fill="none" stroke="#E9C46A" stroke-width="1.6" stroke-dasharray="3 4"/>'
        '<circle cx="40" cy="537" r="8" fill="#F25C8C"/><path d="M120 528 L127 537 L120 546 L113 537 Z" fill="#4F8FEA"/></svg>')
E_online = [('All 20 games', 'All 27 games'), (band, ''), (ch[j0:j1], door)]
# Who goes first: Leo, not the imposter (the first speaker is never an imposter)
o = open(B + 'IMP_07_order.html').read()
i = o.index('data-cast'); k = o.index('>Amber<', i)
svgs = re.findall(r'<svg.*?</svg>', o[i:k], re.S)
s1 = svgs[0].replace('width="101" height="101"', 'width="84" height="84"'); s2 = svgs[1].replace('width="84" height="84"', 'width="101" height="101"')
seg = o[i:k].replace(svgs[0], '@@S1@@', 1).replace(svgs[1], '@@S2@@', 1).replace('@@S1@@', s2).replace('@@S2@@', s1)
kim = '>Kim</span>'; leo = '>Leo</span>'
seg = seg.replace(kim, '>@@K@@</span>', 1).replace(leo, kim, 1).replace('>@@K@@</span>', leo, 1)
E_order = [(o[i:k], seg), ('>KIM GOES FIRST<', '>LEO GOES FIRST<')]
shoot([(B + 'LB5_Three.html', S + 'LB5_Two.png', E_two), (B + 'GO_Choose.html', S + 'choose_online.png', E_online), (B + 'IMP_07_order.html', S + 'IMP_07_order.png', E_order)], 2)
