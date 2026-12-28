const assert = require("assert"), Core = require("../js/core.js"), LOGOS = require("../js/logos.js");
const get = n => LOGOS.find(l => l.name === n) || assert.fail("no logo " + n);
const judge = (g, n) => Core.judge(g, get(n), LOGOS);
const tests = {
  "points fall from 1000 to 100 and never rise"() {
    assert.equal(Core.points(0), 1000); assert.equal(Core.points(15), 550); assert.equal(Core.points(30), 100); assert.equal(Core.points(34), 100);
    for (let t = 0; t < 35; t += .1) assert(Core.points(t + .1) <= Core.points(t));
  },
  "a hint costs 150 but a right answer always scores"() {
    assert.equal(Core.points(0, true), 850); assert(Core.points(34, true) > 0);
  },
  "the picture starts at 4 blocks and is sharp at 30 s"() {
    assert.equal(Core.GRID[Core.stepAt(0)], 4); assert.equal(Core.GRID[Core.stepAt(29.9)], 96); assert.equal(Core.GRID[Core.stepAt(30)], 0); assert.equal(Core.GRID[Core.stepAt(35)], 0);
  },
  "spelling, accents, case and nicknames"() {
    for (const [g, n] of [["mcdonalds", "McDonald's"], ["MACCAS", "McDonald's"], ["skoda", "Škoda"], ["citroën", "Citroën"], ["coca cola", "Coca-Cola"], ["vw", "Volkswagen"], ["wolkswagen", "Volkswagen"], ["addidas", "Adidas"], ["starbcuks", "Starbucks"], ["paramount+", "Paramount+"], ["twitter", "X"]])
      assert.equal(judge(g, n), "right", g);
  },
  "airlines work with or without the last word"() {
    for (const g of ["turkish", "Turkish Airlines", "turkish airways"]) assert.equal(judge(g, "Turkish Airlines"), "right", g);
    assert.equal(judge("lot", "LOT Polish Airlines"), "right"); assert.equal(judge("air china", "Air India"), "wrong");
    assert.equal(judge("china eastern", "China Southern Airlines"), "wrong");
  },
  "every mode has enough logos, sorted the way they were asked for"() {
    for (const n of [1, 2, 3]) assert(LOGOS.filter(l => l.level === n && l.cat !== "Aviation").length >= 30);
    assert(LOGOS.filter(l => l.cat === "Aviation").length >= 30);
    for (const [n, v] of [["McDonald's", 1], ["Spotify", 1], ["Evernote", 2], ["Škoda", 3]]) assert.equal(get(n).level, v);
  },
  "wrong, empty and half answers"() {
    assert.equal(judge("puma", "Nike"), "wrong"); assert.equal(judge("  !", "Nike"), "empty");
    assert.equal(judge("nke", "Nike"), "wrong");
    assert.equal(judge("google", "Google Chrome"), "partial"); assert.equal(judge("google", "Google"), "right");
    assert.equal(judge("chrome", "Google"), "wrong");
  },
  "every main name is right only for its own logo"() {
    for (const a of LOGOS) for (const b of LOGOS) {
      const v = Core.judge(a.name, b, LOGOS);
      if (a === b) assert.equal(v, "right", a.name);
      else if (v === "right") assert(b.alt.map(Core.norm).includes(Core.norm(a.name)), `${a.name} accepted for ${b.name}`);
    }
  },
  "the daily set is ten different logos, stable, easy first"() {
    for (let d = 20000; d < 20400; d++) {
      const s = Core.daily(d, LOGOS);
      assert.equal(new Set(s.map(l => l.name)).size, 10);
      assert.deepEqual(s.map(l => l.level), [1, 1, 1, 1, 2, 2, 2, 2, 3, 3]);
    }
    assert.deepEqual(Core.daily(20000, LOGOS), Core.daily(20000, LOGOS));
    assert.notDeepEqual(Core.daily(20000, LOGOS), Core.daily(20001, LOGOS));
  },
  "the day follows the local calendar"() {
    assert.equal(Core.dayNumber(new Date(2026, 11, 26, 0, 1)) - Core.dayNumber(new Date(2026, 11, 25, 23, 59)), 1);
    assert.equal(Core.dayNumber(new Date(2026, 2, 30)) - Core.dayNumber(new Date(2026, 2, 28)), 2);
  },
  "practice prefers logos you haven't seen"() {
    const seen = LOGOS.slice(0, LOGOS.length - 10).map(l => l.name);
    assert(Core.practice(LOGOS, seen).every(l => !seen.includes(l.name)));
  },
  "every category fills a game, every logo has artwork"() {
    for (const c of new Set(LOGOS.map(l => l.cat))) assert(LOGOS.filter(l => l.cat === c).length >= 10, c);
    for (const l of LOGOS) { assert(l.svg.startsWith("<svg") && !/undefined|NaN/.test(l.svg), l.name); assert(/^#[0-9a-f]{6}$/i.test(l.bg), l.name); }
  },
};
let bad = 0;
for (const [n, f] of Object.entries(tests)) try { f(); console.log("ok   " + n); } catch (e) { bad++; console.log("FAIL " + n + "\n     " + e.message); }
console.log(bad ? bad + " failed" : "All passed, " + LOGOS.length + " logos"); process.exit(bad ? 1 : 0);
