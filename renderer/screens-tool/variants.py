import re
from shoot import shoot, HERE
B = str(HERE / 'boards') + '/'
S = str(HERE / 'shots') + '/'
inv = open(B + 'GO_PartyInvite.html').read()
# Kim's seat (yellow) as one chunk
k0 = inv.index('<ellipse cx="150.75" cy="323"'); k1 = inv.index('<rect x="231.25" y="280"')
kim = inv[k0:k1]
open_seat = lambda x, y: (f'<rect x="{x - 20}" y="{y}" width="40" height="40" rx="20" fill="none" stroke="#F6E9D7" stroke-opacity="0.4" stroke-width="1.5" stroke-dasharray="4 4"/>'
                          f'<path d="M{x - 7} {y + 20} h14 M{x} {y + 13} v14" stroke="#F6E9D7" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round"/>')
seat3 = open_seat(251.25, 280)
assert seat3 in inv, 'seat3'
name = lambda x, n: f'<text x="{x}" y="345" text-anchor="middle" font-family="Figtree, sans-serif" font-size="12" font-weight="800" fill="#F6E9D7">{n}</text>'
opentext = lambda x: f'<text x="{x}" y="345" text-anchor="middle" font-family="Figtree, sans-serif" font-size="12" font-weight="700" fill="#F6E9D7" fill-opacity="0.5">Open seat</text>'
assert name(150.75, 'Kim') in inv and opentext(251.25) in inv
teal = ('<ellipse cx="251.25" cy="323" rx="19" ry="4" fill="#000000" opacity="0.4"/>'
        '<path d="M251.25 283 L270 317 H232.5 Z" fill="#45C9A3" stroke="#45C9A3" stroke-width="5" stroke-linejoin="round"/>'
        '<path d="M241.5 307 q3.2 -4 6.4 0 M254.6 307 q3.2 -4 6.4 0" stroke="#1B1446" stroke-width="2.4" fill="none" stroke-linecap="round"/>')
E1 = [(kim, open_seat(150.75, 280)), (name(150.75, 'Kim'), opentext(150.75))]
E3 = [(seat3, teal), (opentext(251.25), name(251.25, 'Leo'))]
jobs = [
  (B + 'GO_Choose.html', S + 'choose.png', [('All 20 games', 'All 27 games')]),
  (B + 'GO_PartyInvite.html', S + 'invite1.png', E1),
  (B + 'GO_PartyInvite.html', S + 'invite2.png', []),
  (B + 'GO_PartyInvite.html', S + 'invite3.png', E3),
  (B + 'GO_PartyPick.html', S + 'pick.png', []),
  (B + 'GO_OnePhone.html', S + 'onephone.png', []),
  (B + 'GO_OnePhoneSolo.html', S + 'solo.png', []),
]
for n in ['MS_01_opening', 'MS_02_lobby', 'MS_05_pass', 'MS_06_civilian', 'MS_07_mafia', 'MS_08_doc', 'MS_09_sheriff', 'MS_11_narrator', 'MS_12_phonedown', 'MS_13_whowon', 'MS_14_ending']:
    jobs.append((B + n + '.html', S + n + '.png', []))
shoot(jobs, 2)
