# Paint Chip cut: per round Ashlee's pick (real speed), Kim's pick (1.6×), the reveal; pass screens dropped; the wrap at the end.
import json, sys
sys.path.insert(0, '/home/claude/cap')
from cast_edit import render
CAP, OUT = sys.argv[1], sys.argv[2]
d = json.load(open(CAP + '/log.json')); L = dict(d['log'])
from PIL import Image
FR = d['frames']
def has_card(fn):  # the white swatch card is on screen only while someone is picking (never on the pass screen)
    im = Image.open(fn if fn.startswith('/') else '/home/claude/cap/' + fn).convert('L').crop((100, 1150, 380, 1300)).resize((28, 15))
    return sum(im.getdata()) / (28 * 15) > 170
def last_card(t0, t1):
    ok = [t for fn, t in FR if t0 <= t <= t1 and has_card(fn)]; return max(ok) if ok else t0
def first_card(t0, t1):
    ok = [t for fn, t in FR if t0 <= t <= t1 and has_card(fn)]; return min(ok) if ok else t0
plan, out_marks = [], []
def seg(a, b, sp=1.0, tag=None):
    start = sum((y - x) / s for x, y, s in plan); plan.append((a, b, sp));
    if tag: out_marks.append((tag, start))
for r in range(3):
    seg(L[f'r{r}_ashlee'] - 0.15, last_card(L[f'r{r}_alock'], L[f'r{r}_alock'] + 0.5) + 0.02, 1.0, f'r{r}_a')  # ends on the LOCKED IN stamp, before the pass screen
    seg(first_card(L[f'r{r}_kim'] - 0.3, L[f'r{r}_kim'] + 1.0), L[f'r{r}_klock'] + 0.1, 1.6, f'r{r}_k')  # starts once the pass screen has gone
    seg(L[f'r{r}_klock'] + 0.1, L[f'r{r}_scored'] + 1.5, 1.0, f'r{r}_rev')
seg(L['r2_next'] + 0.25, L['end'] - 0.6, 1.0, 'wrap')
M = dict(out_marks)
ev = [{'t': 0, 'k': 'open'}]
for r in range(3):
    ev += [{'t': M[f'r{r}_a'] + 0.05, 'k': 'pop'}, {'t': M[f'r{r}_k'] - 0.05, 'k': 'tick'}, {'t': M[f'r{r}_k'], 'k': 'swish'}, {'t': M[f'r{r}_rev'], 'k': 'tick'}, {'t': M[f'r{r}_rev'] + 1.0, 'k': 'whoosh'}, {'t': M[f'r{r}_rev'] + 2.3, 'k': 'ding'}]
ev += [{'t': M['wrap'], 'k': 'swish'}, {'t': M['wrap'] + 0.4, 'k': 'crown'}]
ov = [
    {'t0': 0.15, 't1': M['r0_k'] - 0.1, 'y': 545, 'text': 'Guess it before Ashlee does', 'emoji': '🎨', 'size': 46},
    {'t0': M['wrap'] + 1.6, 't1': 999, 'y': 900, 'text': 'How close would you get?', 'emoji': '👇', 'size': 50},
]
total, segs = render(CAP, plan, OUT, ev, ov)
print('rendered', OUT, round(total, 2), 's'); print(json.dumps(M))
