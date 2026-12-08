# Turn a slow-motion screenshot capture (frames + page-time stamps) into a 1080×1920 TikTok cut:
# the real game screen at 0.82 scale (so its content sits inside TikTok's safe area) over a blurred copy of itself,
# segments chosen by markers, optional speed per segment, text overlays, then music + sfx via audio.py.
import json, sys, subprocess, os, bisect
from PIL import Image, ImageFilter, ImageDraw, ImageFont
W, H, FPS = 1080, 1920, 30
SC = 0.82; GX = int((W - 1080 * SC) / 2); GY = 230 - int(140 * SC)
FONT = '/home/claude/clipgen/node_modules/@expo-google-fonts/figtree/900Black/Figtree_900Black.ttf'
EMOJI = '/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf'
def load(fn, cache={}):
    if fn not in cache:
        if len(cache) > 6: cache.clear()
        im = Image.open(fn).convert('RGB')
        bg = im.resize((270, 551)).filter(ImageFilter.GaussianBlur(14)).resize((W, int(W * im.height / im.width)))
        bg = bg.crop((0, (bg.height - H) // 2, W, (bg.height - H) // 2 + H)); bg = Image.eval(bg, lambda v: int(v * 0.55))
        fg = im.resize((int(im.width * SC), int(im.height * SC)), Image.LANCZOS)
        mask = Image.new('L', fg.size, 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, fg.width - 1, fg.height - 1), 34, fill=255)
        frame = bg.copy(); sh = Image.new('L', fg.size, 0); ImageDraw.Draw(sh).rounded_rectangle((0, 0, fg.width - 1, fg.height - 1), 34, fill=140)
        frame.paste((0, 0, 0), (GX + 10, GY + 18), sh.filter(ImageFilter.GaussianBlur(18)))
        frame.paste(fg, (GX, GY), mask); cache[fn] = frame
    return cache[fn]
def pill(img, text, cy, t_in, t, bg=(255, 255, 255), fg=(18, 22, 26), size=50, emoji=None):
    p = max(0.0, min(1.0, (t - t_in) / 0.25))
    if p <= 0: return img
    d = ImageDraw.Draw(img); f = ImageFont.truetype(FONT, size); tw = d.textlength(text, font=f)
    ew = 0
    if emoji: fe = ImageFont.truetype(EMOJI, 109); eimg = Image.new('RGBA', (140, 140), (0, 0, 0, 0)); ImageDraw.Draw(eimg).text((0, 0), emoji, font=fe, embedded_color=True); eimg = eimg.crop(eimg.getbbox()).resize((size + 6, size + 6)); ew = size + 22
    w, h = tw + ew + 64, size + 40; x0 = (W - w) / 2; y0 = cy - h / 2 - (1 - p) * 30
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0)); ld = ImageDraw.Draw(layer)
    ld.rounded_rectangle((x0, y0, x0 + w, y0 + h), h / 2, fill=bg + (int(240 * p),))
    ld.text((x0 + 32, y0 + h / 2), text, font=f, fill=fg + (int(255 * p),), anchor='lm')
    if emoji: layer.paste(eimg, (int(x0 + 32 + tw + 16), int(y0 + h / 2 - eimg.height / 2)), eimg)
    return Image.alpha_composite(img.convert('RGBA'), layer).convert('RGB')
def render(cap_dir, plan, out, events, overlays):
    d = json.load(open(cap_dir + '/log.json')); fr = d['frames']; ts = [f[1] for f in fr]
    root = os.path.dirname(os.path.dirname(os.path.dirname(cap_dir)))  # frames paths are relative to the capture cwd
    def path(fn): return fn if os.path.isabs(fn) else os.path.join('/home/claude/cap', fn)
    # plan: list of (page_t0, page_t1, speed); build output→page time map
    segs = []; acc = 0
    for a, b, sp in plan: dur = (b - a) / sp; segs.append((acc, acc + dur, a, sp)); acc += dur
    total = acc; n = int(total * FPS)
    tmp = out.replace('.mp4', '.part.mp4')
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], stdin=subprocess.PIPE)
    for i in range(n):
        t = i / FPS; s = next(x for x in segs if x[0] <= t < x[1] + 1e-9) if t < total else segs[-1]
        pt = s[2] + (t - s[0]) * s[3]; k = max(0, bisect.bisect_right(ts, pt) - 1)
        img = load(path(fr[k][0])).copy()
        for ov in overlays:
            if ov['t0'] <= t < ov['t1']: img = pill(img, ov['text'], ov['y'], ov['t0'], t, emoji=ov.get('emoji'), bg=tuple(ov.get('bg', (255, 255, 255))), fg=tuple(ov.get('fg', (18, 22, 26))), size=ov.get('size', 50))
        ff.stdin.write(img.tobytes())
    ff.stdin.close(); ff.wait()
    ev = {'v': 6, 'duration': total, 'events': events, 'quiet': [], 'T': {}}
    evf = out.replace('.mp4', '.events.json'); wav = out.replace('.mp4', '.wav'); json.dump(ev, open(evf, 'w'))
    subprocess.run(['python3', '/home/claude/clipgen/audio.py', evf, wav], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', out], check=True)
    for f in (tmp, wav, evf): os.remove(f)
    return total, segs
