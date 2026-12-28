(() => {
  const $ = id => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const fmt = n => n.toLocaleString("en-GB");
  const byName = new Map(LOGOS.map(l => [l.name, l]));

  // ---------- saved on this device only ----------
  const store = {
    get(k, or) { try { return JSON.parse(localStorage.getItem("blurt." + k)) ?? or; } catch { return or; } },
    set(k, v) { try { localStorage.setItem("blurt." + k, JSON.stringify(v)); } catch { /* private mode: play on without saving */ } },
  };

  // ---------- sound ----------
  let audio, soundOn = store.get("sound", true);
  function beep(freq, at = 0, len = .08, vol = .05, type = "square") {
    if (!soundOn) return;
    try {
      audio = audio || new AudioContext();
      if (audio.state === "suspended") audio.resume();
      const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
    } catch { /* no audio available */ }
  }
  const sfx = {
    step: n => beep(180 + n * 28, 0, .04, .018),
    right: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, i * .07, .16, .045)),
    wrong: () => { beep(150, 0, .12); beep(110, .1, .18); },
    miss: () => [330, 262, 196].forEach((f, i) => beep(f, i * .13, .2, .04)),
  };
  function showSound() { $("sound").textContent = soundOn ? "Sound on" : "Sound off"; $("sound").setAttribute("aria-pressed", soundOn); }
  $("sound").onclick = () => { soundOn = !soundOn; store.set("sound", soundOn); showSound(); if (soundOn) sfx.step(12); };

  // ---------- views ----------
  let view = "home";
  function show(name) {
    view = name;
    document.body.dataset.view = name;
    for (const v of ["home", "practice", "game", "end"]) $(v).hidden = v !== name;
    $("quit").hidden = name === "home";
    $("quit").textContent = name === "game" ? "Leave game" : name === "end" && !game.daily ? "Change mode" : "Back to start";
    if (name !== "game") document.body.classList.remove("typing");
    scrollTo(0, 0);
  }
  function floodPage(colour) {
    const r = $("tile").getBoundingClientRect();
    Pixel.flood($("flood"), colour, { x: r.x + r.width / 2, y: r.y + r.height / 2 }, calm.matches);
    document.body.classList.toggle("flooded", !!colour);
    if (colour) {
      document.body.style.setProperty("--fill", colour);
      document.body.style.setProperty("--on", Pixel.inkOn(colour));
    }
  }
  let filled = null;
  const setFill = c => { filled = c; floodPage(c); };

  // ---------- home ----------
  const today = () => Core.dayNumber();
  function streak() {
    const s = store.get("streak", { last: 0, n: 0 });
    return s.last >= today() - 1 ? s.n : 0;
  }
  function home() {
    game = null;
    setFill(null);
    show("home");
    const d = store.get("daily", null), mine = d && d.day === today() ? d : null, s = streak();
    const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long" });
    if (mine && mine.done) {
      $("playDaily").textContent = "See today’s result";
      $("dailyNote").textContent = `You scored ${fmt(sum(mine.results))}. New logos at midnight.` + (s > 1 ? ` ${s} days in a row.` : "");
    } else {
      $("playDaily").textContent = mine ? `Continue today’s ten` : `Play today’s ten`;
      $("dailyNote").textContent = mine ? `You’re on logo ${mine.results.length + 1} of ${Core.ROUNDS}.`
        : `${date}. The same logos for everyone, one try.` + (s ? ` Streak: ${s} day${s > 1 ? "s" : ""}.` : "");
    }
    startDemo();
  }

  // ---------- practice ----------
  // Aviation has its own mode, so it stays out of the three difficulty modes
  const level = n => l => l.level === n && l.cat !== "Aviation";
  const MODES = [
    ["Easy", level(1), "Logos everybody knows.", "McDonald's"],
    ["Medium", level(2), "You’ve seen it somewhere.", "Evernote"],
    ["Niche", level(3), "Good luck.", "Škoda"],
    ["Aviation", l => l.cat === "Aviation", "Airlines, planes, rockets.", "Lufthansa"],
  ];
  const TOPICS = [["Everything", () => true],
    ...[...new Set(LOGOS.map(l => l.cat))].filter(c => c !== "Aviation").sort().map(c => [c, l => l.cat === c])];

  for (const [name, test, about, face] of MODES) {
    const b = document.createElement("button"), c = Pixel.make(384), w = document.createElement("span");
    b.type = "button"; b.dataset.mode = name; c.className = "tile"; c.setAttribute("aria-hidden", "true"); w.className = "words";
    w.innerHTML = "<strong></strong><small></small><small></small>";
    w.children[0].textContent = name; w.children[1].textContent = about;
    b.append(c, w); b.onclick = () => startPractice(name, test);
    $("modes").append(b);
    Pixel.load(byName.get(face)).then(m => Pixel.mosaic(c, m, 14));
  }
  for (const [name, test] of TOPICS) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = name;
    b.onclick = () => startPractice(name, test);
    $("packs").append(b);
  }
  function practice() {
    game = null; demoRun++;
    setFill(null);
    show("practice");
    const best = store.get("best", {});
    MODES.forEach(([name, test], i) => {
      $("modes").children[i].querySelector("small:last-child").textContent =
        `${LOGOS.filter(test).length} logos` + (best[name] ? `. Best: ${fmt(best[name])}` : "");
    });
    $("practiceTitle").focus({ preventScroll: true });
  }
  $("goPractice").onclick = practice;

  // The title is drawn by the same mosaic code as the logos
  async function drawTitle() {
    const c = $("title"), master = Pixel.make(960, 330), x = master.getContext("2d");
    c.width = 960; c.height = 330;
    try { await document.fonts.load("800 330px Bricolage"); } catch { /* fallback font */ }
    let run = 0;
    const paint = n => {
      x.clearRect(0, 0, 960, 330);
      x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim();
      x.font = "800 330px Bricolage, system-ui, sans-serif"; x.textBaseline = "alphabetic";
      const m = x.measureText("Blurt"), left = m.actualBoundingBoxLeft, k = Math.min(1.25, 956 / (left + m.actualBoundingBoxRight));
      x.save(); x.scale(k, 1); x.fillText("Blurt", left + 2 / k, 300); x.restore();
      Pixel.mosaic(c, master, n);
    };
    const play = async () => {
      const me = ++run;
      if (!calm.matches) for (const n of [9, 13, 18, 25, 36, 52, 80, 130]) {
        paint(n); await new Promise(r => setTimeout(r, 170));
        if (me !== run) return;
      }
      paint(0);
    };
    c.onpointerenter = play;
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { run++; paint(0); });
    play();
  }

  let demoRun = 0;
  async function startDemo() {
    const me = ++demoRun, avoid = new Set(Core.daily(today(), LOGOS).map(l => l.name));
    const list = Core.shuffle(LOGOS.filter(l => l.level === 1 && !avoid.has(l.name)));
    const wait = ms => new Promise(r => setTimeout(r, ms));
    for (let i = 0; me === demoRun; i = (i + 1) % list.length) {
      const master = await Pixel.load(list[i]);
      $("demoName").textContent = "";
      for (let s = calm.matches ? 7 : 0; s < Core.GRID.length; s++) {
        if (me !== demoRun) return;
        Pixel.mosaic($("demo"), master, Core.GRID[s]);
        const t = s / (Core.GRID.length - 1) * Core.REVEAL;
        $("demoPoints").textContent = `${fmt(Core.points(t))} points`;
        if (calm.matches) s = Core.GRID.length - 2;
        await wait(calm.matches ? 4000 : 480);
      }
      if (me !== demoRun) return;
      $("demoName").textContent = list[i].name;
      await wait(1800);
    }
  }

  // ---------- a game ----------
  let game = null;
  const sum = rs => rs.reduce((a, r) => a + r.p, 0);

  function startDaily() {
    const d = store.get("daily", null);
    const ok = d && d.day === today() && d.names.every(n => byName.has(n));
    const day = ok ? d : { day: today(), names: Core.daily(today(), LOGOS).map(l => l.name), results: [], t: 0, hint: false, done: false };
    game = { daily: day, title: "Today’s ten", logos: day.names.map(n => byName.get(n)), results: day.results };
    if (day.done) return finish(false);
    begin(day.t, day.hint);
  }
  function startPractice(name, test) {
    const seen = store.get("seen", []);
    game = { title: name, pack: [name, test], logos: Core.practice(LOGOS.filter(test), seen), results: [] };
    begin(0, false);
  }
  function save(extra) {
    if (game && game.daily) store.set("daily", Object.assign(game.daily, extra));
  }

  let round = null, raf = 0;
  $("steps").innerHTML = "<b></b>".repeat(Core.GRID.length - 1);

  function begin(t, hint) {
    demoRun++;
    show("game");
    nextRound(t, hint);
  }

  async function nextRound(t = 0, hint = false) {
    const g = game, logo = g.logos[g.results.length];
    cancelAnimationFrame(raf);
    round = null;
    if (filled) setFill(null);
    $("told").hidden = true; $("ask").hidden = false;
    $("guess").value = ""; say("");
    $("hint").disabled = hint; $("hint").textContent = "Hint, −150 points";
    $("tile").getContext("2d").clearRect(0, 0, 768, 768);
    $("tile").setAttribute("aria-label", "Pixelated logo");
    status();
    $("guess").focus({ preventScroll: true });
    const master = await Pixel.load(logo);
    if (game !== g) return;
    round = { logo, master, t, hint, step: -1, saved: t, live: true };
    if (hint) say(hintText(logo));
    let last = performance.now();
    const r = round;
    (function tick(now) {
      if (round !== r || !r.live) return;
      // A hidden tab stops the frames, so capping the gap also pauses the clock
      r.t += Math.min(.1, Math.max(0, (now - last) / 1000)); last = now;
      draw(r);
      if (r.t >= Core.REVEAL + Core.GRACE) return settle("time");
      raf = requestAnimationFrame(tick);
    })(last);
  }

  function draw(r) {
    const s = Core.stepAt(r.t);
    if (s !== r.step) {
      if (r.step >= 0) sfx.step(s);
      r.step = s;
      Pixel.mosaic($("tile"), r.master, Core.GRID[s]);
      [...$("steps").children].forEach((b, i) => b.classList.toggle("gone", i < s));
    }
    $("worth").textContent = Core.points(r.t, r.hint);
    if (r.t - r.saved > .5) { r.saved = r.t; save({ t: r.t, hint: r.hint }); }
  }

  function status() {
    // While the answer is showing, stay on the logo just played
    const g = game, at = g.results.length - ($("told").hidden ? 0 : 1);
    $("pips").innerHTML = g.logos.map((_, i) => {
      const r = g.results[i];
      return `<li class="${i === at ? "now" : ""}">${r ? `<i style="width:${r.p / 10}%"></i><span class="sr">${r.p}</span>` : ""}</li>`;
    }).join("");
    $("roundNo").textContent = `Logo ${at + 1} of ${g.logos.length}`;
    $("total").textContent = `${fmt(sum(g.results))} points`;
  }

  function say(text, bad) { $("say").textContent = text; $("say").className = bad ? "bad" : ""; }
  const hintText = l => {
    const words = l.name.split(" ").map(w => w.replace(/[^\p{L}\p{N}]/gu, "").length);
    return `${l.cat}. ${words.length > 1 ? words.join(" + ") : words[0]} letter${words.join() === "1" ? "" : "s"}, starting with ${l.name[0]}.`;
  };

  $("ask").onsubmit = e => {
    e.preventDefault();
    const r = round;
    if (!r || !r.live) return;
    const guess = $("guess").value.trim(), v = Core.judge(guess, r.logo, LOGOS);
    if (v === "empty") return;
    if (v === "right") return settle("right");
    if (v === "partial") { say(`Close. ${guess} what?`); return; }
    sfx.wrong();
    r.t = Math.min(r.t + Core.WRONG_COST, Core.REVEAL + Core.GRACE - .5);
    draw(r);
    say(`Not ${guess}. The clock jumped ${Core.WRONG_COST} seconds.`, true);
    $("guess").value = "";
    $("guess").classList.remove("nope"); void $("guess").offsetWidth; $("guess").classList.add("nope");
  };
  $("hint").onclick = () => {
    const r = round;
    if (!r || !r.live || r.hint) return;
    r.hint = true; $("hint").disabled = true;
    say(hintText(r.logo)); draw(r); save({ hint: true, t: r.t });
    $("guess").focus({ preventScroll: true });
  };
  $("pass").onclick = () => { if (round && round.live) settle("pass"); };

  let openedAt = 0;
  function settle(how) {
    const r = round, g = game, won = how === "right";
    r.live = false;
    cancelAnimationFrame(raf);
    const p = won ? Core.points(r.t, r.hint) : 0;
    g.results.push({ p, t: +r.t.toFixed(1), step: r.step });
    save({ results: g.results, t: 0, hint: false });
    if (!g.daily) {
      const seen = store.get("seen", []).filter(n => n !== r.logo.name); seen.push(r.logo.name);
      store.set("seen", seen.slice(-Math.floor(LOGOS.length * .7)));
    }
    (won ? sfx.right : sfx.miss)();
    // Race through the remaining steps, then hold the sharp logo
    const rest = Core.GRID.slice(r.step + 1), ms = calm.matches ? 0 : 320 / Math.max(1, rest.length);
    rest.forEach((n, i) => setTimeout(() => { if (round === r) Pixel.mosaic($("tile"), r.master, n); }, ms * (i + 1)));
    setFill(Pixel.mainColour(r.logo, r.master));

    const n = Core.GRID[r.step], sec = r.t < 10 ? r.t.toFixed(1) : Math.round(r.t);
    $("tile").setAttribute("aria-label", `${r.logo.name} logo`);
    $("verdict").textContent = won ? `+${p} points` : how === "time" ? "Out of time" : "No points";
    $("answer").textContent = r.logo.name;
    $("detail").textContent = won ? `You got it after ${sec} seconds` + (n ? `, from ${n} × ${n} blocks.` : `, once it was sharp.`)
      : "It was hiding in there the whole time.";
    const last = g.results.length === g.logos.length;
    $("next").textContent = last ? "See your score" : "Next logo";
    $("ask").hidden = true; $("told").hidden = false;
    document.body.classList.remove("typing");
    status();
    openedAt = performance.now();
    $("answer").focus({ preventScroll: true });
  }
  function advance() {
    if (!game || view !== "game" || $("told").hidden) return;
    if (game.results.length < game.logos.length) nextRound(); else finish(true);
  }
  $("next").onclick = advance;
  addEventListener("keydown", e => {
    // Enter moves on, but not from the same key press that sent the guess
    if (e.key === "Enter" && !e.repeat && view === "game" && !$("told").hidden && performance.now() - openedAt > 350 && !(e.target.closest && e.target.closest("button"))) {
      e.preventDefault(); advance();
    }
  });

  // ---------- results ----------
  function finish(fresh) {
    const g = game, total = sum(g.results), key = g.daily ? "daily" : g.title, best = store.get("best", {});
    demoRun++;
    cancelAnimationFrame(raf); round = null;
    if (filled) setFill(null);
    const record = fresh && total > (best[key] || 0), before = best[key];
    if (record) { best[key] = total; store.set("best", best); }
    if (g.daily && fresh) {
      const s = store.get("streak", { last: 0, n: 0 });
      if (s.last !== g.daily.day) store.set("streak", { last: g.daily.day, n: s.last === g.daily.day - 1 ? s.n + 1 : 1 });
      save({ done: true });
    }
    show("end");
    const got = g.results.filter(r => r.p).length, quick = g.results.filter(r => r.p).sort((a, b) => a.t - b.t)[0];
    $("endTitle").textContent = g.title;
    $("endScore").textContent = fmt(total);
    $("endNote").textContent = `${got} of ${g.logos.length} named.` +
      (quick ? ` Fastest: ${g.logos[g.results.indexOf(quick)].name}, ${quick.t} seconds.` : "") +
      (record && before ? ` Your best yet, up from ${fmt(before)}.` : !record && best[key] > total ? ` Your best is ${fmt(best[key])}.` : "") +
      (g.daily && streak() > 1 ? ` ${streak()} days in a row.` : "");
    $("again").textContent = g.daily ? "Practise more" : "Play again";
    $("endStatus").textContent = "";
    $("wall").innerHTML = "";
    g.logos.forEach((logo, i) => {
      const r = g.results[i], li = document.createElement("li"), b = document.createElement("button"), c = Pixel.make(256);
      const name = document.createElement("strong"), pts = document.createElement("span");
      name.textContent = logo.name; pts.textContent = r.p ? `${r.p} points` : "Missed";
      c.className = "tile"; b.type = "button"; b.append(c, name, pts); li.append(b); $("wall").append(li);
      Pixel.load(logo).then(m => {
        const n = r.p ? Core.GRID[r.step] : 0;
        let sharp = false;
        const set = on => { sharp = on; Pixel.mosaic(c, m, on ? 0 : n); };
        set(false);
        b.onpointerenter = e => { if (e.pointerType === "mouse") set(true); };
        b.onpointerleave = e => { if (e.pointerType === "mouse") set(false); };
        b.onclick = e => { if (e.pointerType !== "mouse") set(!sharp); };
      });
    });
    $("endScore").focus({ preventScroll: true });
  }
  $("again").onclick = () => game.daily ? practice() : startPractice(...game.pack);
  $("share").onclick = async () => {
    const g = game, when = g.daily ? new Date(g.daily.day * 864e5).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : g.title;
    const sq = g.results.map(r => Core.square(r.p));
    const text = `Blurt, ${when}: ${fmt(sum(g.results))} / 10,000\n${sq.slice(0, 5).join("")}\n${sq.slice(5).join("")}` +
      (location.protocol.startsWith("http") ? `\n${location.origin}${location.pathname}` : "");
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; }
    catch {   // older way, for browsers that block the clipboard on local files
      const a = document.createElement("textarea");
      a.value = text; a.style.position = "fixed"; a.style.opacity = 0; document.body.append(a); a.select();
      try { ok = document.execCommand("copy"); } catch { /* reported below */ }
      a.remove(); $("share").focus();
    }
    $("endStatus").textContent = ok ? "Copied. It doesn’t give away any logos." : "Your browser blocked copying.";
  };

  $("playDaily").onclick = startDaily;
  $("quit").onclick = () => { if (round) { save({ t: round.live ? round.t : 0 }); round.live = false; } round = null; if (game && !game.daily) practice(); else home(); };

  // ---------- window ----------
  // Fit the tile above the on-screen keyboard, which dvh ignores
  const vv = window.visualViewport;
  function fit() {
    const h = vv ? vv.height : innerHeight;
    document.documentElement.style.setProperty("--vh", h + "px");
    document.body.classList.toggle("typing", view === "game" && document.activeElement === $("guess") && matchMedia("(pointer: coarse)").matches && h < 520);
    if (document.body.classList.contains("typing")) scrollTo(0, 0);
  }
  (vv || window).addEventListener("resize", fit);
  addEventListener("resize", () => { if (filled) Pixel.flood($("flood"), filled, { x: 0, y: 0 }, true); });
  $("guess").addEventListener("focus", fit); $("guess").addEventListener("blur", fit);

  fit(); showSound(); drawTitle(); home();
})();
