# GameNightRoom clips

Vertical 16.7 s clips of Rarest Finds cards (style C, "window seat", in the Rarest Finds 2 look), posted to TikTok, Instagram and YouTube through Buffer. Files in `clips/` are public so Buffer can fetch them.

- `clips/rf-NNN-<card>.mp4`: one clip per Daily, showing a card from Rarest Finds #NNN. A clip only posts after its day is over, so it never spoils today's cards.
- `cards/<card>.json`: the card (from the Rarest Finds cards file) plus a `clip` block: `pick` (a Legendary answer, world-atlas 50m name), `path` (pin keyframes, seconds and lon/lat: 1.8 s on a wrong country, hold to 3.6, 4.5 between, 5.4 on the pick, hold to 30), `try` (3.0, the wrong-pin moment), optional `fact`/`sub` overrides, `revealLon`, `day`, `slot`.
- `renderer/`: `npm install`, then `node render.mjs ../cards/<card>.json ../clips/rf-NNN-<card>.mp4 --style C` (needs ffmpeg). `--stills 1,5,10` writes PNG frames instead.
- `posted.json`: what has been rendered and queued.

## Schedule (from Dec 5, Aman Dec 4)
| PT | What | TikTok | Instagram | YouTube |
|---|---|---|---|---|
| 09:00 | Daily (style Q) | ✓ | ✓ | ✓ |
| 12:00 | Guess it | ✓ | | |
| 16:00 | Guess it (a different game) | ✓ | ✓ | ✓ |
| 19:00 | Platform: shelf spin, or a new game on launch day | ✓ | | ✓ |

YouTube takes at most 3 posts a day through Buffer. Buffer's free plan holds 10 scheduled posts per channel, so TikTok can be queued 2 days ahead. The running calendar is the project doc "claude/Social clips · calendar.md".

## Safe zones (all three apps)
TikTok, Reels and Shorts crop about 50 px off each side, cover the top ~230 px with their own bars, cover everything below y ~1620 with the caption, and cover the right edge (x > ~880) between y 950 and 1650 with their buttons. The renderer keeps every word, button, tag and card inside that area (header content at y 230–330, floor content at y 1264–1530, tags and buttons left of x 872 in the button band). Check new layouts with `--stills … --guides`, which paints the covered areas red.

## Sound
Every clip has an original soundtrack made by `renderer/audio.py` (needs numpy and scipy). It's all synthesized, so there's no licensed music to worry about.

**Lo-fi from Dec 4 (Aman: "more relaxing and lofi", the old groove was "too gamey").** The Daily (style Q, v5) and Guess it / spin (v6) clips share `lofi_bed()`: 80 BPM with a lazy swing, a Rhodes-style electric piano on Fmaj9 – Em7 – Dm9 – Cmaj9 with a sparse melody on top, a warm bass, soft dusty drums (no drums during the countdowns), vinyl hiss and crackle, a little tape wobble and a dark top end. The effects are soft too (`soft_effects()`): wooden taps instead of beeps and ticks, a filtered swell instead of the drum roll, an electric-piano chord with a few chimes instead of the fanfare and crash, no brass. The old 116 BPM marimba groove is still below for the retired styles A–C only.

`render.mjs` and `social.mjs` write the clip's timings, run audio.py and mux the result in (about -13 to -14 LUFS, peaks under -1 dBTP). Use `--silent` to skip it. Set `KEEP_EV=1` with social.mjs to keep the timings file for re-running audio.py by hand.

## Rarest Finds 2 look (Dec 3)
Clips follow the Daily as Rarest Finds 2 built it: the H1 card (top bar with FLIGHT 5 OF 5, pips and ALTITUDE; the eyebrow and the Yellowtail prompt with the timer ring; no country names on the map; the arrow luggage tag; a red Lock in pin), a wrong try ("X isn't on the list · try again", `clip.try` = the time, the pin must be on a non-answer then), the tag reading BOARDED, then the take-off: the map fades into the sky, the white plane climbs at the tier's angle (Legendary 40°) on a dashed trail, the altitude counts up (default 37,500 → 47,500 ft, `clip.fromFt`, `clip.prior` = the four earlier flights' tiers), the scene cross-fades from Cruising altitude to Next to the sun, LEGENDARY in gold with a gold glow, and the result card (COUNTRY · LEGENDARY, +1,000, ▲ 10,000 ft, the card's fact). No answer map, no takeover. The scene art (`assets/scene-J6.png`, `scene-J7.png`) comes from the boards via `extract-scenes.mjs`. Facts must not name another right answer (use the Dec 3 rewrites).

## Style Q · "Guess the rarest" (Dec 3, the default from Dec 4)
Built for retention after the first posts held viewers for only 3–5 s. `node render.mjs ../cards/<card>.json ../clips/q-rf-NNN-<card>.mp4 --style Q` makes a 9.8 s loop:
- frame 1 already shows the question in big type (`clip.hook`, e.g. "Name a country with a Z in its name"), the map and the CTA ("Today's 5 are live · link in bio", gamenightroom.com/daily), which stay on screen the whole clip;
- 0.45–2.3 s: up to three common answers drop in with tags ("COMMON PICKS · +100"), spread out and away from the pick (`clip.common` overrides the choice, `clip.commonPts` the pin spots);
- 2.9–5.9 s: "PAUSE · GUESS THE RAREST" with a 3-2-1 clock and "Comment your guess";
- 6.6 s: a drum roll, then the Legendary pick drops in gold (pin at the last point of `clip.path`), "LEGENDARY · +1,000" and the result card with the safe fact;
- the last 0.35 s fades back to frame 1, so it loops.
The camera fits the pins inside x 150–790 so nothing sits under the apps' buttons. Sound is audio.py's v5 branch (the lo-fi bed; soft taps for the pins, electric-piano notes for the countdown, a swell into the reveal, a soft chord for Legendary). Use thumbnailOffset 0 (frame 1 is the hook).

## Beyond the Daily (Dec 4): the schedule and two new templates
Aman (Dec 4): 12:00 is the Daily (style Q); the other slots are about the platform and the other games. So **12:00 = Daily (style Q), 17:00 = a "Guess it" round from another game, 20:00 = the shelf spin (platform)**.
- `renderer/social.mjs posts/<post>.json clips/<post>.mp4` renders both (`--stills 0,2.6,9 --guides` for checks). Posts live in `posts/`.
- **guess** (`g-…`, 10.2 s, loops): frame 1 is the question over that game's lid, in the lid's colours (`LIDS[game].box`/`ink`). Three players drop their guesses on a track (`min`/`max`/`guesses`, `fmt` like "{v}°F", `dp`), "PAUSE · WHAT'S YOUR GUESS?" 3-2-1, then the answer card (`answer`, `fact`) and "CLOSEST WINS" crown. Only games with a lid: Thermostat, Ballpark, Second Guess, Life Size, Long Shot, Paint Chip, Trendline, Pin Drop, Past Forward, Dial It In. Content comes from "Content packs v4" (always the sourced answer and its `src`). Pick guesses at least ~165 px apart on the track and make one clearly closest.
- **spin** (`s-…`, 9.6 s, loops): "Can't pick a game for tonight?" The shelf of 20 lids spins and lands on `game`, then `line` (one sentence on how it plays) and two tags (own phones; free, no download). Land only on games whose rules are known: Opening Bid, Imposter, Camera Roll, Pin Drop, Paint Chip, Trendline, Thermostat, Second Guess, Life Size, Long Shot, Ballpark, Past Forward, Mic Drop, X Marks.
- **Looks like the platform (Aman, Dec 4).** Every clip, the Daily too, opens with the platform's shared header ([←] GameNightRoom [•••], wordmark at y 292). The players are the platform's own four characters, drawn by `character()` in social.mjs to match the cover art: pink sphere (capsule eyes, D smile), yellow tilted rounded square (one eye, "<" wink), teal rounded triangle (closed ^ ^ eyes, no mouth), blue rounded diamond. Never invent other avatars. Text: lines are balanced (`balanced()`), nothing right of x 872 below y 900, no text touching another element; check `--stills … --guides` before rendering. Guess layout: header 292 · eyebrow 398 · question 476–560 · stage centre 832 (answer card 664 wide) · track 1240 · CTA 1384. Spin layout: header 292 · hook 414/496 · script line 580 · reel centre 818 · characters 1082 · line ~1190 · tagline 1302 · CTA 1384.
- **Open on the prompt (Aman, Dec 4).** The Daily (style Q) and Guess it clips start with a 2.2 s prompt screen on the game's own colour, with only two things on it, both there from the first frame: the question as big as it fits in the top half (centred near y 590, up to 136 px; 3 lines, or 4 if that makes it 10% bigger without a short word alone on a line), and under it "NOW PLAYING" (Daily: "NOW PLAYING · TODAY'S DAILY") over the game's card box, 500 px wide at y 1210 (the Daily uses the Pin Drop box). No header or button. Any line reaching below y 900 stays inside x 208–872. Then a 0.4 s hand-off into the game, which runs 2.2 s late (Daily 12.0 s, Guess it 12.4 s). The loop fades back to this screen, and it is the thumbnail (offset 100 ms). The spin has no prompt screen.
- `renderer/lids.mjs` holds the 20 approved lids (project doc "Game lids v1 (20 lids).json"); `tools-render-lids.mjs` rasterizes them with the real fonts into `assets/lids/`.
- Media URL: use `https://raw.githubusercontent.com/gamenightroom/gamenightroom-clips/<sha>/clips/<file>` (Buffer accepts it); jsDelivr sometimes refuses a file for good.


## New formats on test (Dec 5): `renderer/formats.mjs`
Aman (Dec 5) kept the regular schedule exactly as it is and added one test post a day **at 17:30 PT on TikTok and Instagram** (YouTube is at Buffer's 3-a-day limit), Dec 5–10, plus an Instagram carousel at 12:00 on Dec 6. The plan, the reserved cards and the files are in `posted.json` → `formatTests`. Review on Dec 12: keep the formats that hold viewers, retire the rest.

Every format keeps the shared identity: the platform header, the four characters, the Jet Age navy, the red CTA and gamenightroom.com/daily, and the lo-fi soundtrack (audio.py v6). No made-up percentages or player counts; tiers are the card's own; facts never name another right answer.

- `node renderer/formats.mjs posts/<post>.json clips/<post>.mp4 --style T|F|U|L|K`, or `--style IG <outdir>` for the carousel (5 PNGs, 1080×1350). `--stills … --guides` for checks.
- **T · Beat the clock** (11.3 s): the question and a 5-second clock, then the map: "if you said one of these" (Common), then the Legendary pick.
- **F · Fail of the day** (10 s): Yellow drags the pin over the Legendary country, hovers, and locks in a Common one next door; "<Country> was RIGHT THERE.", then the reveal. Post fields: `drag` [{t, lon, lat}] (last point = where it locks), `lockName`, `frame` (extra lon/lat to fit), `say1`–`say3`, `oops`.
- **U · Unfinished reveal** (9.8 s): the Common picks, then a gold "A LEGENDARY ONE · ???" card with `hint`; "Comment your guess", "Answer tomorrow". The next day posts the answer (a style Q clip of the same card).
- **L · Tier list** (9.3 s): five rows; `tiers` {c, u, r, e: [map names]} slam in, the Legendary row counts down, then the pick.
- **K · Obvious answers lose** (10.7 s): "For Krillion players · Obvious answers lose." `obvious` (map names) get struck through, a 3-second clock, then the Legendary pick on the map (`zoom`).
- **IG · carousel**: hook, "Most people say…" (`slides.common`), "A little rarer…" (`slides.rarer`), "The rarest one:" with the fact, "Today's 5 are live".
- All take the card fields plus `clip.pick`, `clip.path` (the pick's lon/lat as the last point), `clip.hook`, `clip.fact`, and optional `clip.common`/`clip.minSep`.

## Easy trivia (Dec 5): the default from Dec 6
Aman (Dec 5): lean into trivia. Of ~3,200 views, only "Name a country with a Z" held viewers past 5 s (43% on TikTok, 47% on Instagram); shelf spins, how-tos and the platform clip lost TikTok viewers in under 2 s, and every reveal so far landed after most viewers had left. So every feed clip is now an easy question with the answer inside 4 s:
- **Daily cards: `node renderer/formats.mjs cards/<id>.json clips/e-rf-NNN-<id>.mp4 --style E`** (7.0 s loop). Frame 1 is the question with a 3-second clock ("3 SECONDS · GO", "Say one out loud"); at 3.3 s the map: up to three Common picks land under "MOST PEOPLE SAY · +100" by ~3.6 s, the Legendary pick turns gold at ~4.3 s with the result card; "Got a rarer one? Comment it" at 5.3 s; it fades back to frame 1. Uses the card's `clip.hook`, `clip.pick`, `clip.path` (last point = the pick) and optional `clip.fact`, `clip.common`, `clip.seconds`, `clip.nudge`, `clip.ask`. Stills: `--stills 0.1,3.9,4.6,6.2 --guides`.
- **Guess it: `node renderer/social.mjs posts/g-<game>-<slug>.json clips/e-<game>-<slug>.mp4`** is now fast by default (7.0 s loop): frame 1 is "GUESS IT · 3 SECONDS", the question and a 3-second clock; at 3.3 s the game screen, the three guesses drop, the answer lands at ~4.0 s and the card counts up; the crown at ~4.8 s. `--classic` renders the Dec 4 timing (12.4 s). Optional post fields `seconds`, `nudge`. Stills: `--stills 0.1,3.6,4.6,6.2 --guides`.
- **Easy means** the average Gen Z viewer can say an answer within 3 seconds. Daily cards: broad prompts with famous Common answers (letter-z, spanish-official, ends-in-stan, borders-china), not lines on the map. Guess it: everyday famous things people have a gut number for.
- The shelf spin and how-to videos are no longer posted to the feed (keep the how-tos for the profile).
