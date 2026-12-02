# GameNightRoom clips

Vertical 20 s clips of Rarest Finds cards (style C, "window seat"), posted to TikTok, Instagram and YouTube through Buffer. Files in `clips/` are public so Buffer can fetch them.

- `clips/rf-NNN-<card>.mp4`: one clip per Daily, showing a card from Rarest Finds #NNN. A clip only posts after its day is over, so it never spoils today's cards.
- `cards/<card>.json`: the card (from the Rarest Finds cards file) plus a `clip` block: `pick` (a Legendary answer, world-atlas 50m name), `path` (pin keyframes, seconds and lon/lat), optional `fact`/`sub` overrides, `revealLon`, `day`, `slot`.
- `renderer/`: `npm install`, then `node render.mjs ../cards/<card>.json ../clips/rf-NNN-<card>.mp4 --style C` (needs ffmpeg). `--stills 1,5,10` writes PNG frames instead.
- `posted.json`: what has been rendered and queued.
