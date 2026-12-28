# Blurt

A logo starts as 4 × 4 blocks and slowly sharpens. Name it early for more points.

## Start

Open `index.html` in a browser (double-click works). No sign-up, install, server or internet needed.
To put it online, upload the folder to any static host, such as GitHub Pages.

Tests: `node test/test.js`

## Rules

- Ten logos a game. Each is worth 1,000 points at first, falling to 100 when it is fully sharp at 30 seconds. After 35 seconds it's a miss.
- A wrong guess moves the clock forward 2 seconds: a clearer picture, for fewer points.
- A hint costs 150 points and gives the category, length and first letter.
- Small typos, missing accents and common nicknames (VW, Maccas) are accepted.
- **Today's ten** is the same for everyone and changes at midnight. One try; it resumes if you reload.
- **Practice** is unlimited, in four modes: Easy, Medium, Niche and Aviation. You can also pick a single topic.
  Aviation logos appear in their own mode, in Everything and in Today's ten, but not in Easy, Medium or Niche.

Scores, streaks and progress are saved in the browser only. There is no server, so there is no shared leaderboard, and anyone who reads the code can find the answers.

## Change things

| File | |
|---|---|
| `js/core.js` | Timing, scoring, answer checking, the daily pick |
| `js/pixel.js` | The mosaic and the colour flood |
| `js/game.js` | Screens, input, sound, saving |
| `tools/logos.txt` | The logo list: names, nicknames, level, category, colours |
| `js/logos.js` | Generated from that list; don't edit |

After editing `tools/logos.txt`:

```
npm i --no-save @iconify-json/logos @iconify-json/simple-icons simple-icons svg-path-bbox
node tools/build-logos.js
```

Changing the list also changes which logos come up in future daily sets.

## Credits

Artwork from [SVG Logos](https://github.com/gilbarbara/logos) and [Simple Icons](https://simpleicons.org), both CC0. Font: Bricolage Grotesque (OFL, see `fonts/OFL.txt`).
The logos themselves are trademarks of their owners, who aren't connected with this game.
