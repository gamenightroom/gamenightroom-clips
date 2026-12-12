# GameNightRoom clips

The social videos for GameNightRoom (TikTok, Instagram and YouTube), and the tools that make them. Posts go out through Buffer.

**Strategy, rules and the schedule live in `MARKETING.md`.** The scheduled task "GameNightRoom (Social)" runs it every day. This README covers only how the files and tools work.

## Folders

- `renderer/`: every video template. Run `npm install` there first. You also need ffmpeg, plus python3 with numpy and scipy.
- `clips/`: finished videos. They are public, so Buffer can fetch them.
- `cards/`: Daily (Rarest Finds) cards with a `clip` block: `pick`, `path` (pin keyframes), `try`, optional `fact`/`sub`, `revealLon`, `day`.
- `posts/`: post files for the non-Daily templates.
- `posted.json`: everything rendered and queued.

## Templates

`MARKETING.md`'s format library lists which formats are in use. For any template, add `--stills 0,2.6,9 --guides` to get PNG frames with the covered areas painted red, and check them before a full render.

- **Daily card, style Q** ("guess the rarest"): `node render.mjs ../cards/<card>.json ../clips/<out>.mp4 --style Q`. Add `--no-intro --tease` for a tease that holds back the answer. Spoiler rule: never tease a day that hasn't been played.
- **Guess it / spin:** `node social.mjs ../posts/<post>.json ../clips/<out>.mp4`. Guess it works only for games with a lid in `lids.mjs`. Spins only land on games whose rules are known.
- **Formats** (`formats.mjs --style T|F|U|L|K|E`, or `--style IG <outdir>` for a 5-image carousel):
  - T: beat the clock;
  - F: fail of the day;
  - U: unfinished reveal;
  - L: tier list;
  - K: obvious answers lose;
  - E: easy 3-second trivia.
- **Paint Chip "pick the real color":** `colorpick.mjs`.
- **Who's closer:** `closer.mjs`.
- **Holiday lists:** `holiday.mjs`.
- **Explainers** (real screens in a phone): `imposter-explainer.mjs`, `ob-explainer.mjs`, `micdrop-explainer.mjs`, built on `explainer.mjs`. They need captures from a local run of the site (`capture/*.py`).
- **Skits:** `dna.mjs`, `pizza.mjs`, `therapy.mjs`, `family.mjs`, built on `skitkit.mjs`, `dining.mjs` and `skit_audio.py`. Without voices they use babble (`babble.py`) and captions.

## Look

- Every clip uses the platform's identity: the [←] GameNightRoom [•••] header and the four characters exactly as in the game (pink sphere, yellow tilted square, teal triangle, blue diamond; no arms). Never invent other avatars.
- Text lines are balanced, and nothing touches another element.
- Phone mockups use true iPhone proportions.

## Safe zones (all three apps, 1080×1920)

The apps cover:
- about 50 px on each side;
- the top ~230 px;
- everything below y ~1620;
- the right edge (x > ~872) between y 900 and 1650, where their buttons sit.

Keep every word, button and tag outside those areas. `--guides` paints them red.

## Sound

Every clip has an original, synthesized lo-fi soundtrack from `renderer/audio.py`, so there is no licensed music. It is normalized to -14 LUFS with a true peak of -1.5. Use `--silent` to skip it.

## Media for Buffer

Commit and push the render, then call Buffer `upload_asset` with `https://raw.githubusercontent.com/gamenightroom/gamenightroom-clips/<full sha>/clips/<file>`.
