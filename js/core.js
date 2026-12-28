// Rules of the game: no DOM in here, so test/test.js can run it in Node.
const Core = (() => {
  const ROUNDS = 10;
  const REVEAL = 30;        // seconds until the logo is fully sharp
  const GRACE = 5;          // seconds it then stays on screen
  const MAX = 1000, MIN = 100;
  const WRONG_COST = 2;     // seconds a wrong guess moves the clock forward
  const HINT_COST = 150;    // points
  // Blocks across the tile at each step. 0 means fully sharp.
  const GRID = [4, 6, 8, 10, 12, 14, 17, 20, 24, 29, 35, 43, 54, 70, 96, 0];

  const stepAt = t => Math.min(GRID.length - 1, Math.max(0, Math.floor(t / REVEAL * (GRID.length - 1))));

  function points(t, hint) {
    const p = Math.round(MAX - (MAX - MIN) * Math.min(1, Math.max(0, t) / REVEAL));
    return Math.max(MIN / 2, p - (hint ? HINT_COST : 0));
  }

  const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, "and").replace(/\+/g, "plus").replace(/[^a-z0-9]/g, "");

  function distance(a, b) {   // edits, counting a swapped pair of letters as one
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }

  // "Turkish" and "Turkish Airways" are fine for Turkish Airlines
  const answers = logo => {
    const all = [logo.name, ...logo.alt], base = (logo.name.match(/^(.+) (?:Airlines|Airways)$/) || [])[1];
    return (base ? [...all, base, base + " Airlines", base + " Airways"] : all).map(norm);
  };

  // "right", "partial" (right family, not the exact name), "wrong" or "empty"
  function judge(guess, logo, all) {
    const g = norm(guess);
    if (!g) return "empty";
    const ok = answers(logo);
    if (ok.includes(g)) return "right";
    // "google" for Google Chrome: no penalty, ask for the full name
    const words = logo.name.split(/\s+/);
    for (let n = 1; n < words.length; n++) if (g.length > 2 && g === norm(words.slice(0, n).join(""))) return "partial";
    // Typos are fine, unless they spell a different logo in the game
    if (all.some(o => o !== logo && answers(o).includes(g))) return "wrong";
    const slack = n => n >= 9 ? 2 : n >= 5 ? 1 : 0;
    return ok.some(a => distance(g, a) <= slack(a.length)) ? "right" : "wrong";
  }

  function rng(seed) {   // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, rand = Math.random) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // Local calendar day as a whole number, so the daily set changes at the player's midnight.
  const dayNumber = (d = new Date()) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

  // Same ten for everyone, easy first. A logo returns only after its whole level has been used.
  function daily(day, all) {
    return [4, 4, 2].flatMap((n, k) => {
      const pool = all.filter(l => l.level === k + 1), turns = Math.floor(pool.length / n);
      const mixed = shuffle(pool, rng(Math.floor(day / turns) * 31 + k * 7919 + 1));
      return mixed.slice((day % turns) * n, (day % turns) * n + n);
    });
  }

  // Unseen logos first
  function practice(pool, seen, rand) {
    const fresh = shuffle(pool.filter(l => !seen.includes(l.name)), rand);
    const old = shuffle(pool.filter(l => seen.includes(l.name)), rand);
    return shuffle(fresh.concat(old).slice(0, ROUNDS), rand);
  }

  const square = p => p >= 750 ? "🟩" : p >= 450 ? "🟨" : p > 0 ? "🟧" : "⬛";

  return { ROUNDS, REVEAL, GRACE, MAX, MIN, WRONG_COST, HINT_COST, GRID, stepAt, points, norm, distance, judge, rng, shuffle, dayNumber, daily, practice, square };
})();
if (typeof module !== "undefined") module.exports = Core;
