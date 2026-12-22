(() => {
  "use strict";
  const el = id => document.getElementById(id);
  const field = el("field");
  const prizes = ["Paper", "Offer", "Grant", "Friday", "Graduation"];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let angle, hits, shots, time, flight, celebration, paused, ended, aiming, lastPrize;
  let visible = true, frame = 0, previous = 0;
  const rewards = new Map();
  const show = (id, yes) => el(id).setAttribute("visibility", yes ? "visible" : "hidden");
  const transform = (id, value) => el(id).setAttribute("transform", value);
  const translate = p => 'translate(' + p.x + ' ' + p.y + ')';

  function reset() {
    rewards.clear();
    lastPrize = null;
    hits = angle = time = 0;
    shots = 0;
    flight = celebration = null;
    aiming = ended = false;
    el("result").hidden = true;
    el("field").setAttribute("tabindex", "0");
    el("toggle").hidden = el("reset").hidden = false;
    el("status").textContent = "10 shots remaining";
    setPaused(reduced);
    updateScore();
    render();
  }

  function updateScore() {
    el("score").textContent = hits;
    el("unit").textContent = hits === 1 ? "hit" : "hits";
    el("shots").textContent = (physics.limit - shots) + " left";
  }

  function setPaused(value) {
    paused = value;
    field.parentNode.classList.toggle("paused", value);
    show("overlay", value);
    const action = paused ? "Resume" : "Pause";
    el("toggle").title = action;
    el("toggle").setAttribute("aria-label", action + " game");
    schedule();
  }

  function aimAt(event) {
    const rect = field.getBoundingClientRect();
    const x = 200 * (event.clientX - rect.left) / rect.width;
    const y = 560 * (event.clientY - rect.top) / rect.height;
    const dy = Math.max(230, 500 - y);
    const correction = 210 * ((dy - 75) / 1120) ** 2;
    aim(Math.atan2(x - 100, dy + correction));
  }

  function aim(value) {
    angle = Math.max(-physics.maxAngle, Math.min(physics.maxAngle, value));
    aiming = true;
    let path = "";
    for (let i = 0; i <= 17; i++) {
      const p = physics.ball(i / 60, angle);
      path += (i ? "L" : "M") + p.x + " " + p.y;
    }
    el("aim").setAttribute("d", path);
  }

  function fire() {
    if (paused) return setPaused(false);
    if (ended || flight || celebration) return;
    shots++;
    flight = { start: time, angle, ...physics.trace(time, angle, hits) };
    updateScore();
  }

  function celebrate() {
    hits++;
    updateScore();
    celebration = { age: 0 };
    const choices = prizes.filter(p => p !== lastPrize);
    const prize = choices[Math.floor(Math.random() * choices.length)];
    lastPrize = prize;
    rewards.set(prize, (rewards.get(prize) || 0) + 1);
    const message = prize + " +1";
    el("prize").textContent = message;
    el("status").textContent = "Congrats! " + message + ". " + hits + " hits.";
  }

  function advance(dt) {
    if (celebration) {
      celebration.age += dt;
      if (celebration.age < 1.28) return;
      celebration = null;
      time = 0;
      if (shots === physics.limit) finish();
      return;
    }
    time += dt;
    if (!flight || time < flight.start + flight.time) return;
    time = flight.start + flight.time;
    if (flight.points) celebrate();
    else if (shots === physics.limit) finish();
    else el("status").textContent = "Miss. " + (physics.limit - shots) + " shots left.";
    flight = null;
  }

  function render() {
    show("pumpkin", !celebration && !ended);
    show("reward", !!celebration);
    show("shot", !!flight);
    show("ammo", !flight && !ended);
    show("aim", aiming && !flight && !celebration && !ended);
    if (celebration) {
      const {age} = celebration;
      const scale = reduced ? 1 : Math.min(1, age * 9, (1.28 - age) * 8);
      transform("reward", 'translate(100 133) scale(' + scale + ')');
    } else {
      transform("pumpkin", translate(physics.target(time, hits)));
    }
    const t = flight ? time - flight.start : 0;
    const rotation = (flight ? flight.angle : angle) * 180 / Math.PI;
    transform("sling", 'rotate(' + rotation + ' 100 500)');
    const pull = flight ? -9 * Math.sin(t * 72) * Math.exp(-15 * t) : aiming ? 20 : 13;
    el("ammo").setAttribute("cy", 425 + pull);
    el("band").setAttribute("d", 'M75 425L100 ' + (425 + pull) + ' 125 425');
    if (flight) {
      const p = physics.ball(t, flight.angle), tail = physics.ball(Math.max(0, t - .028), flight.angle);
      transform("ball", translate(p));
      el("trail").setAttribute("d", 'M' + tail.x + ' ' + tail.y + 'L' + p.x + ' ' + p.y);
    }
  }

  function tick(now) {
    const dt = Math.min(.05, (now - previous) / 1000);
    previous = now;
    advance(Math.max(0, dt));
    render();
    frame = ended ? 0 : requestAnimationFrame(tick);
  }

  function schedule() {
    cancelAnimationFrame(frame);
    previous = performance.now();
    if (visible && !document.hidden && !ended && !paused) frame = requestAnimationFrame(tick);
  }

  function finish() {
    ended = true;
    el("toggle").hidden = el("reset").hidden = true;
    // Fictional Pumpkin University honors, determined solely by this round.
    const honor = hits === physics.limit ? "Global Top 1%" :
      hits >= 8 ? "Distinguished" : hits >= 5 ? "Outstanding" :
      hits >= 2 ? "Rising" : "Junior";
    el("honor").textContent = honor;
    el("summary").textContent = hits + " / " + physics.limit + " hits";
    const tally = el("tally");
    tally.replaceChildren();
    for (const [name, count] of [...rewards].sort((a,b) => b[1] - a[1])) {
      const row = document.createElement("div");
      const item = document.createElement("dt");
      const amount = document.createElement("dd");
      item.textContent = name;
      amount.textContent = "×" + count;
      row.append(item, amount);
      tally.append(row);
    }
    el("field").setAttribute("tabindex", "-1");
    el("result").hidden = false;
    el("status").textContent = honor + " Slingshot Scholar. " + el("summary").textContent;
    el("again").focus({preventScroll: true});
  }

  field.addEventListener("pointermove", e => {
    if (!ended && !paused) aimAt(e);
  });
  field.addEventListener("pointerleave", () => { aiming = false; angle = 0; });
  field.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button !== 0 || ended) return;
    field.focus({preventScroll: true});
    field.setPointerCapture(e.pointerId);
    if (!paused) aimAt(e);
  });
  field.addEventListener("pointerup", e => {
    if (!field.hasPointerCapture(e.pointerId) || e.button !== 0) return;
    if (!paused) aimAt(e);
    fire();
  });
  field.addEventListener("keydown", e => {
    if (ended || !["ArrowLeft", "ArrowRight", " ", "Enter", "p", "P"].includes(e.key)) return;
    e.preventDefault();
    if (e.key.startsWith("Arrow")) aim(angle + (e.key === "ArrowLeft" ? -.02 : .02));
    else if (!e.repeat && e.key.toLowerCase() === "p") setPaused(!paused);
    else if (!e.repeat) fire();
  });
  el("toggle").onclick = () => setPaused(!paused);
  el("reset").onclick = reset;
  el("again").onclick = () => { reset(); field.focus({preventScroll: true}); };
  document.addEventListener("visibilitychange", schedule);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(field);
  reset();
})();
