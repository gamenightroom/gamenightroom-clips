# GameNightRoom clips

Vertical 16.7 s clips of Rarest Finds cards (style C, "window seat", in the Rarest Finds 2 look), posted to TikTok, Instagram and YouTube through Buffer. Files in `clips/` are public so Buffer can fetch them.

- `clips/rf-NNN-<card>.mp4`: one clip per Daily, showing a card from Rarest Finds #NNN. A clip only posts after its day is over, so it never spoils today's cards.
- `cards/<card>.json`: the card (from the Rarest Finds cards file) plus a `clip` block: `pick` (a Legendary answer, world-atlas 50m name), `path` (pin keyframes, seconds and lon/lat: 1.8 s on a wrong country, hold to 3.6, 4.5 between, 5.4 on the pick, hold to 30), `try` (3.0, the wrong-pin moment), optional `fact`/`sub` overrides, `revealLon`, `day`, `slot`.
- `renderer/`: `npm install`, then `node render.mjs ../cards/<card>.json ../clips/rf-NNN-<card>.mp4 --style C` (needs ffmpeg). `--stills 1,5,10` writes PNG frames instead.
- `posted.json`: what has been rendered and queued.

## Safe zones (all three apps)
TikTok, Reels and Shorts crop about 50 px off each side, cover the top ~230 px with their own bars, cover everything below y ~1620 with the caption, and cover the right edge (x > ~880) between y 950 and 1650 with their buttons. The renderer keeps every word, button, tag and card inside that area (header content at y 230–330, floor content at y 1264–1530, tags and buttons left of x 872 in the button band). Check new layouts with `--stills … --guides`, which paints the covered areas red.

## Sound
Every clip has an original soundtrack made by `renderer/audio.py` (needs numpy and scipy): a 116 BPM marimba-and-drums groove, plus effects timed to the clip (seatbelt chime, shade, cloud dive, pin drop, a tick each time the tag changes country, the clock, lock-in, tier chimes, the Legendary chord, the fanfare and the ending). It's all synthesized, so there's no licensed music to worry about. `render.mjs` writes the clip's timings, runs audio.py and muxes the result in (about -14 LUFS, -1 dBTP). Use `--silent` to skip it.

## Rarest Finds 2 look (Dec 3)
Clips follow the Daily as Rarest Finds 2 built it: the H1 card (top bar with FLIGHT 5 OF 5, pips and ALTITUDE; the eyebrow and the Yellowtail prompt with the timer ring; no country names on the map; the arrow luggage tag; a red Lock in pin), a wrong try ("X isn't on the list · try again", `clip.try` = the time, the pin must be on a non-answer then), the tag reading BOARDED, then the take-off: the map fades into the sky, the white plane climbs at the tier's angle (Legendary 40°) on a dashed trail, the altitude counts up (default 37,500 → 47,500 ft, `clip.fromFt`, `clip.prior` = the four earlier flights' tiers), the scene cross-fades from Cruising altitude to Next to the sun, LEGENDARY in gold with a gold glow, and the result card (COUNTRY · LEGENDARY, +1,000, ▲ 10,000 ft, the card's fact). No answer map, no takeover. The scene art (`assets/scene-J6.png`, `scene-J7.png`) comes from the boards via `extract-scenes.mjs`. Facts must not name another right answer (use the Dec 3 rewrites).
