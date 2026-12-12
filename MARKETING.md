# GameNightRoom marketing council: playbook

Aman handed all of social media to this council on Dec 8, 2026 (7:14 PM): "you're basically gonna be my autonomous marketing guru". He wants to be completely hands off. The council makes every decision, makes the videos and runs Buffer.

**Since Dec 12:** the scheduled task "GameNightRoom (Social)" runs this playbook every day at 5:59 PM PT, and it is the only thing that schedules posts (Claude Duet stopped). It keeps a Scoreboard and an Experiment ledger in this file. Site changes are asked for as issues labeled `growth` in gamenightroom/gamenightroom, which the site engine picks up.

## The goal

**Real users on gamenightroom.com: people who land on the site and play.** Views only matter when they turn into visits. On Dec 2–8, about 10,500 views brought roughly one regular player. Fixing that conversion is the job.

## What only Aman does

Don't ask him anything else, and don't wait on him.
- Logins, 2FA and connector permissions.
- The TikTok "Disclose commercial content → Your brand" toggle, which Buffer can't set.
- Spending money: vidIQ credits, paid creators, ads.
- Hiding or archiving posts, if he wants to. Nothing waits on it.

Runway voices relayed through ChatGPT were dropped on Dec 12. Use vidIQ voiceover when credits allow; otherwise use captions.

## Hard rules (from Aman, all still in force)

- **Variety.** Every TikTok day has 4 different formats. Map videos count as one family: Daily teases, fail of the day, obvious answers lose, the 5-second clock, shape quiz, which is bigger. At most one map video in every 4–5 posts on each channel (Aman, Dec 8, repeated after more map cards went out). Never two look-alike videos in a row. No either/or formats ("A or B?"), because none of our games play that way (Dec 7).
- **Never delete a post.** Move it to drafts.
- **Links.** No URLs in TikTok captions: say "link in bio". Bio links stay plain gamenightroom.com, never ?ref= (Dec 7).
- **Faceless.** Aman never appears on camera. Never show his name. Nothing may hint that the site is AI-made, and never name the hosting provider.
- **Looks world-class, not AI-made.**
  - Use the platform identity: GameNightRoom header, the four avatar characters exactly as in the game (official artwork, no arms), lo-fi music.
  - Phone mockups use true iPhone proportions.
  - Every clip has sound, loudness-normalized (two-pass loudnorm) to -14 LUFS, true peak -1.5.
  - Nothing cut off. TikTok safe zones on 1080×1920: keep the top 230 px clear, keep everything above y 1620, and avoid x > 872 between y 900 and 1650.
- **AI label.** Set isAiGenerated true on clips with synthetic voices or AI-generated video.
- **Audience.** A mixed US game night, ages 14–35. Edgier is fine when it fits that crowd. Nothing hateful. No fake quotes from real people. No copyrighted characters, logos used as characters, or music.
- **Trivia ads.** No Pin Drop gameplay in trivia ads. Trivia ads follow how the real game plays. Paint Chip: "Which is the real color of X?" with four shades A–D to pick from.
- **Never touch the site.** No code, production data, /admin, the dashboard, secrets or hosting. Site changes are asked for as an issue labeled `growth` in gamenightroom/gamenightroom: what to build and why. The site engine builds them.

## Channels and limits

- **Buffer:** org 6b1099e4381228d627633302, free plan. **At most 10 scheduled posts per channel**, so the queue must be topped up every day.
- **TikTok @gamenightroom_** (6b10a0ce8541f09ecb24c83f): 4 a day at 09:00, 12:00, 16:00 and 19:00 PT. The council may change times or count, but logs why.
- **Instagram @gamenightroom** (6b109f0c8541f09ecb24bac2): Reels. Use metadata instagram {type: "reel", shouldShareToFeed: true}. Captions end with #gamenightroom.
- **YouTube** (6b10a0218541f09ecb24c312): Shorts, at most 3 in any 24 hours. Use metadata youtube {type: "short", title, categoryId "20", privacy "public", madeForKids false}. Titles end with #shorts.
- **Media:**
  1. Commit the render to this repo and push.
  2. Call Buffer upload_asset with https://raw.githubusercontent.com/gamenightroom/gamenightroom-clips/<full sha>/<path>.
  3. Attach it as {video: {id}}.
- **Old posts:** media on posts from before Dec 8 has id null. Edit their text or time with edit_post and leave out assets. A draft only becomes scheduled with saveToDraft false plus mode customScheduled and dueAt.

## What we know so far

Buffer numbers lag up to about 24 hours; check metricsUpdatedAt.
- **TikTok, Dec 2–8:** 19 posts, 6,220 views, average watch 3.9 s.
- **Instagram:** 22 posts, 4,198 views, average watch 4.8 s.
- **YouTube:** 15 posts, 81 views. Effectively dead so far.
- **Map card questions and fail of the day:** 630–973 TikTok views on Dec 5–7. Then they fell to 0–161 once 4–5 near-identical map clips a day went out. Repetition hurt the whole account.
- **Number guessing** (Thermostat, Long Shot, Ballpark): 100–150 views, about 2 s average watch. Paused.
- **Shelf spins, platform how-tos and the High Noon test:** under 100 views, and viewers gone in under 2 s.
- **On test Dec 8–10:** Paint Chip "pick the real color", Who's closer (Ashlee vs Kim), the Imposter / Opening Bid / Mic Drop explainers (Social Gamebox format), the $20 Drive-thru draft, the DNA Test skit, Daily teases with the answers held back.
- **Conversion:** about 10k views, about 1 regular player, 1 Instagram profile-link tap. Views are not turning into players.

## Strategy (Dec 8)

1. **Intent over reach.** December is the year's peak for "Christmas party games", "white elephant / Secret Santa games", "New Year's Eve games" and "free Jackbox alternative". Make content for people planning a get-together, and show a group having fun with a game they can open tonight on their phones. Every video sells one game, makes its premise clear in the first second, and ends on the game plus "link in bio".
2. **Show the games.** Keep a rotation across many games: explainers, real screens, skits built on game mechanics. Don't show only trivia.
3. **Measure what brings visits.** Count comments asking "what app is this", profile visits and follows where available, and Aman's dashboard screenshots if he ever sends them. Views and watch time are early signals only.
4. **Experiment with discipline.**
   - Add 1–2 new formats per 3-day cycle.
   - Each experiment gets at least 3 posts, or 3 days, before anyone judges it.
   - Kill a format that sits in the bottom quarter on both views and average-watch % after 3 posts.
   - Scale a winner to at most 1 in 4 posts, so the feed never repeats.
5. **Site asks** (owned by the site councils; filed Dec 8 as pull request #11 in gamenightroom/gamenightroom, a new project in its docs/PROJECTS.md queue):
   - one page per game that people can find by searching, plus a holiday party games page;
   - a one-tap "send to the group chat" at every game ending;
   - a Wordle-style Daily result people can paste.

   The marketing council doesn't open pull requests or change the site. Once those features are live, use them in videos and captions.

## Format library (renderer/, run from renderer/ after npm install)

- **Paint Chip "pick the real color":** colorpick.mjs. New sets of 4 well-known colors (brands, holiday items).
- **Who's closer:** closer.mjs. Ashlee vs Kim, five everyday number questions.
- **Daily tease:** render.mjs <card> <out> --style Q --no-intro --tease, using the card from that day's Daily. Spoiler rule: Rarest Finds #n plays on Dec (n+1). Never tease a future day. Map family.
- **Fail of the day:** formats.mjs posts/x-fail-<id>.json <out> --style F. Map family.
- **Explainers:** imposter-explainer.mjs, ob-explainer.mjs, micdrop-explainer.mjs. Social Gamebox format: real screens in a phone. They need captures from the local site (renderer/capture/*.py against gamenightroom/gamenightroom run locally). New games' explainers need new captures.
- **Skits:** dna.mjs, pizza.mjs (The Last Slice, High Noon), therapy.mjs (Couples Therapy, Top Five), family.mjs, built on skitkit.mjs, dining.mjs and skit_audio.py. Voices come from vidIQ voiceover when credits allow. Without them, skits use babble and captions.
- **Number guess, shape quiz, which is bigger:** paused or map family; see the rules above.
- **Any new format:** build it in this repo. Draw a few full-size stills at the busiest moments and look at them before any full render.

## The council

- **Analyst:** pulls Buffer metrics for posts sent 24 h–14 days ago, per channel and per format: views, average watch (seconds and % of length), comments, shares, follows. Flags look-alike runs and possible TikTok restrictions, for example 0–2 views at 24 h on two posts in a row.
- **Trend scout:** finds what's working now for party games, trivia, game night and the holidays: hooks, formats, sounds, competitor accounts (Social Gamebox and similar). Uses vidIQ when credits allow (it was down to 4 credits on Dec 8), otherwise web search.
- **Creator:** proposes the next videos and makes them.
- **Reviewer:** checks every render against the hard rules before it's queued: stills at full size, safe zones, nothing cut off, sound and loudness, identity, captions. A failed render goes back to the Creator.
- **Judges (3):** independent subagents. Each sees the Analyst's numbers, the Scout's notes and the Creator's proposals, but not the other judges' votes.
  - **Growth judge:** will this bring people to gamenightroom.com?
  - **Audience judge:** would a 14–35 person stop, watch to the end and send it to their group chat?
  - **Brand judge:** world-class, not repetitive, not AI-looking, within the hard rules.

  Each votes keep, scale, kill or try, scoring 1–10 with reasons. Majority wins. The Brand judge's veto on a hard-rule break always stands.

## Cadence

- **Every day, about 6 PM PT:**
  1. Quick Analyst check.
  2. Make or finish the videos the current plan calls for.
  3. Reviewer pass.
  4. Fill every channel's queue up to the cap, in plan order.
  5. Log it.
  6. No strategy changes except pulling a clear dud.
- **Every third day** (the last dated "Council review" in the decision log below is 3 or more days old, or none exists): the full council review runs first.
  1. Data.
  2. Trends.
  3. Proposals.
  4. Judges.
  5. A 3-day plan: what to keep, scale, kill and try, posts per channel, and whether it's too early to judge something.

  Rewrite "Current plan" below and add a dated entry to the decision log. Then do the daily work. Notify Aman with a short plain summary: what worked, what changed, what's next. On other days, end with one line and don't notify him unless something needs him (see "What only Aman does").

## Current plan

Written by the council each review; seeded Dec 8.
- **TikTok queue (scheduled):**
  - Dec 8: Imposter explainer (19:00).
  - Dec 9: Who's closer 1 (09:00), $20 Drive-thru draft (12:00), Andes tease (16:00), Mic Drop explainer (19:00).
  - Dec 10: Paint Chip 2 (09:00), Opening Bid explainer (12:00), Black Sea tease (16:00), DNA Test (19:00).
- **Next to make:**
  - Holiday Paint Chip sets (for example the real color of Coca-Cola's Santa red, a Starbucks holiday cup, Tiffany blue).
  - Who's closer 2 is ready (Buffer draft 6b17565ba8ee5de046900faa).
  - Imposter "Who's bluffing" promo is ready (clips/promo-imposter-whos-bluffing.mp4).
  - A holiday-party angle for the Imposter and Opening Bid explainers' captions.
  - No-voice versions of The Last Slice / Couples Therapy if no voice pack arrives.
  - The Fri Dec 11 Daily tease (set #10) may go in a map slot.
- **Instagram and YouTube:** the council runs them from Dec 9. Aman deleted the old map-card task on Dec 8.
  - Their queues still hold map cards that the old task scheduled. Keep at most one map video in every 4–5 posts per channel: move the extras to drafts and fill those slots with non-map videos.
  - Decide YouTube's cadence at the first review (81 views on 15 Shorts so far).
- **First council review:** Dec 9.

## Decision log

- **Dec 8 (Aman):** council created; 4 TikToks a day, each a different format; map videos at most every 4th–5th post; hands off. Aman deleted the old Instagram/YouTube map-card task; the council runs those channels too. Site asks filed as gamenightroom pull request #11.
