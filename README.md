# GameNightRoom clips

Vertical 20 s clips of Rarest Finds cards (style C, "window seat"), posted to TikTok, Instagram and YouTube through Buffer. Files in `clips/` are public so Buffer can fetch them.

- `clips/rf-NNN-<card>.mp4`: one clip per Daily, showing a card from Rarest Finds #NNN. A clip only posts after its day is over, so it never spoils today's cards.
- `cards/<card>.json`: the card (from the Rarest Finds cards file) plus a `clip` block: `pick` (a Legendary answer, world-atlas 50m name), `path` (pin keyframes, seconds and lon/lat), optional `fact`/`sub` overrides, `revealLon`, `day`, `slot`.
- `renderer/`: `npm install`, then `node render.mjs ../cards/<card>.json ../clips/rf-NNN-<card>.mp4 --style C` (needs ffmpeg). `--stills 1,5,10` writes PNG frames instead.
- `posted.json`: what has been rendered and queued.

## Safe zones (all three apps)
TikTok, Reels and Shorts crop about 50 px off each side, cover the top ~230 px with their own bars, cover everything below y ~1620 with the caption, and cover the right edge (x > ~880) between y 950 and 1650 with their buttons. The renderer keeps every word, button, tag and card inside that area (header content at y 230–330, floor content at y 1264–1530, tags and buttons left of x 872 in the button band). Check new layouts with `--stills … --guides`, which paints the covered areas red.

## Sound
Every clip has an original soundtrack made by `renderer/audio.py` (needs numpy and scipy): a 116 BPM marimba-and-drums groove, plus effects timed to the clip (seatbelt chime, shade, cloud dive, pin drop, a tick each time the tag changes country, the clock, lock-in, tier chimes, the Legendary chord, the fanfare and the ending). It's all synthesized, so there's no licensed music to worry about. `render.mjs` writes the clip's timings, runs audio.py and muxes the result in (about -14 LUFS, -1 dBTP). Use `--silent` to skip it.
