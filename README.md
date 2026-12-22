# Whack-a-Nicolas 🔨

**The Ultimate Data Analyst Showdown** — a browser arcade game. One colleague. Nine holes. Infinite data problems.

Pure HTML, CSS and JavaScript. No build step, no dependencies, no backend, no audio files (all sound is synthesized in the browser).

## Play locally

Open `index.html` in a browser. That's it.

## Host it on GitHub Pages

1. Create a new repository on GitHub (e.g. `whack-a-nicolas`).
2. Upload everything in this folder to the repository root (`index.html`, `css/`, `js/`, `.nojekyll`, `README.md`), or from a terminal:
   ```bash
   git init
   git add .
   git commit -m "Whack-a-Nicolas"
   git branch -M main
   git remote add origin https://github.com/<your-user>/whack-a-nicolas.git
   git push -u origin main
   ```
3. In the repository go to **Settings → Pages**, set **Source** to *Deploy from a branch*, choose **main** and **/ (root)**, then Save.
4. After a minute your game is live at `https://<your-user>.github.io/whack-a-nicolas/`.

Share the link and start the lunch-break tournament.

## Code layout

| File | What it does |
|---|---|
| `js/config.js` | Colleague database (editable), message libraries, titles, storage helpers, and **`WAN.selectColleague()`** — the function that always returns Nicolas |
| `js/chars.js` | Nicolas and friends, drawn in pure CSS/emoji |
| `js/audio.js` | WebAudio sound effects, arcade music and voice reactions (starts only after the first click/tap) |
| `js/fx.js` | Particles: confetti, Power BI explosions, DAX glyphs |
| `js/dashboard.js` | Leaderboard storage, awards, insights and the Power BI-style results report (SVG charts) |
| `js/game.js` | Game loop, scoring, special events, bosses, screens |
| `css/style.css` | All styling |

## Customising

- **Colleagues:** *Edit colleague list* on the home screen. Add as many as you like. The selector will still pick Nicolas. That is a business requirement.
- **Tuning:** constants at the top of `js/game.js` (`ROUND_MS`, `FINAL_BOSS_SCORE`, `DEFS`) control round length, final boss threshold and point values.
- **Leaderboard** is stored in the browser's `localStorage` (per device/browser). Use *LEADERBOARD → CLEAR* to reset it.

*All data is fictional. All Nicolas incidents are intentional. No actual data models were harmed.*
