import re, sys, glob, os, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
NAMES = {'dm-serif-display': 'DM Serif Display'}
css = []
for d in sorted(glob.glob(str(HERE / 'node_modules/@expo-google-fonts/*'))):
    pkg = os.path.basename(d)
    fam = NAMES.get(pkg, ' '.join(w.capitalize() for w in pkg.split('-')))
    for f in glob.glob(d + '/*.ttf'):
        m = re.search(r'_(\d{3})', os.path.basename(f))
        w = m.group(1) if m else '400'
        st = 'italic' if 'Italic' in f else 'normal'
        css.append(f"@font-face{{font-family:'{fam}';src:url('file://{f}');font-weight:{w};font-style:{st}}}")
FONTCSS = '<style>' + '\n'.join(css) + '</style>'

def prep(src, edits=()):
    s = open(src).read()
    for a, b in edits:
        assert a in s, (src, a[:60])
        s = s.replace(a, b)
    s = re.sub(r'<script src="\./support\.js"></script>', '', s)
    s = re.sub(r'<link href="https://fonts\.googleapis[^>]*>', '', s)
    m = re.search(r'<helmet>(.*?)</helmet>', s, re.S)
    head = m.group(1) if m else ''
    s = s.replace(m.group(0), '') if m else s
    s = s.replace('<x-dc>', '').replace('</x-dc>', '')
    s = s.replace('</head>', FONTCSS + head + '<style>body{margin:0}</style></head>')
    return s

def shoot(jobs, scale=3):
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--allow-file-access-from-files'])
        pg = b.new_page(viewport={'width': 402, 'height': 660}, device_scale_factor=scale)
        for src, out, edits in jobs:
            tmp = HERE / 'tmp_board.html'
            tmp.write_text(prep(src, edits))
            pg.goto('file://' + str(tmp))
            pg.evaluate('document.fonts.ready')
            pg.wait_for_timeout(250)
            pg.screenshot(path=out, clip={'x': 0, 'y': 0, 'width': 402, 'height': 660})
            print('shot', out)
        b.close()

if __name__ == '__main__':
    jobs = [(f, str(HERE / 'shots' / (pathlib.Path(f).stem + '.png')), ()) for f in sorted(glob.glob(str(HERE / 'boards/*.html')))]
    shoot(jobs, 2)
