(() => {
  "use strict";
  const root = document.querySelector(".arcade");
  const dialog = root.querySelector("dialog");
  const stage = root.querySelector("#stage");
  let session, animation;

  function stop() {
    session?.abort();
    cancelAnimationFrame(animation);
    stage.replaceChildren();
  }

  function listen(node, event, handler) {
    node.addEventListener(event, handler, { signal: session.signal });
  }

  function openGame(tile) {
    stop();
    session = new AbortController();
    const name = tile.querySelector("strong").textContent;
    root.querySelector("#game-title").textContent = name;
    dialog.style.setProperty("--accent", tile.style.getPropertyValue("--accent"));
    if (!dialog.open) dialog.showModal();
    const kind = tile.dataset.game;
    if (kind === "pumpkin") {
      const frame = document.createElement("iframe");
      frame.title = name;
      frame.src = "../assets/slingshot/index.html?v=3";
      stage.append(frame);
      return;
    }
    stage.innerHTML = `<div class="stats"><span></span><span></span></div>
      <svg class="field" viewBox="0 0 480 300" aria-label="${name}"></svg>
      <div class="hint" role="status"></div>
      <div class="controls"></div>`;
    const field = stage.querySelector("svg");
    const hint = stage.querySelector(".hint");
    const controls = stage.querySelector(".controls");
    const [left, right] = stage.querySelectorAll(".stats span");
    const button = (text, action, main = false) => {
      const b = document.createElement("button");
      b.textContent = text;
      if (main) b.className = "main-action";
      b.onclick = action;
      controls.append(b);
      return b;
    };
    function finish(result, note, illustration) {
      stop();
      const end = document.createElement("div");
      end.className = "finish";
      end.textContent = result;
      hint.textContent = note;
      controls.replaceChildren();
      if (illustration) stage.append(illustration);
      stage.append(end, hint, controls);
      button("Play again", () => openGame(tile), true).focus();
    }
    const ui = { field, hint, controls, left, right, button, finish };
    if (kind === "sync") sync(ui);
    else timed(kind, ui);
  }

  root.querySelectorAll("[data-game]").forEach(tile => {
    tile.onclick = () => openGame(tile);
  });
  root.querySelector(".close-game").onclick = () => dialog.close();
  dialog.addEventListener("close", stop);

  // One broadcast moves both robots. Walls stop only the robot next to them.
  const levels = [
    { start: [[0,1],[2,3]], pads: [[2,1],[6,3]], walls: [[3,1],[3,2],[4,2]], par: 4 },
    { start: [[0,2],[7,2]], pads: [[1,3],[6,1]], walls: [[2,1],[2,2],[5,2],[5,3]], par: 6 },
    { start: [[1,0],[6,4]], pads: [[3,2],[6,1]], walls: [[1,2],[3,0],[3,1],[4,3],[4,4],[6,2]], par: 9 },
    { start: [[0,4],[7,0]], pads: [[6,3],[5,0]], walls: [[2,0],[3,2],[4,2],[5,4],[1,3],[6,1]], par: 12 }
  ];
  const moves = {
    ArrowLeft: [-1,0,"←"], ArrowUp: [0,-1,"↑"],
    ArrowDown: [0,1,"↓"], ArrowRight: [1,0,"→"]
  };
  const same = (a,b) => a[0] === b[0] && a[1] === b[1];
  const colors = ["#7356ac", "#16828f"];
  function sync({field, hint, controls, left, right, button, finish}) {
    let level = 0, total = 0, board, history, bots, undo, solved, swipe;
    const xy = ([x,y]) => `translate(${30 + x*60} ${30 + y*60})`;
    const goal = "Use the arrow keys or swipe. Both robots move together. Use walls to park each robot on its matching dock.";
    function build() {
      board = levels[level];
      history = [board.start];
      left.textContent = `Level ${level+1} / ${levels.length}`;
      field.setAttribute("viewBox", "0 0 480 300");
      field.innerHTML = Array.from({length:40}, (_,i) =>
        `<rect x="${i%8*60+2}" y="${Math.floor(i/8)*60+2}" width="56" height="56" rx="9" fill="#f5f7f8" stroke="none"/>`).join("") +
        board.walls.map(p => `<rect transform="${xy(p)}" x="-27" y="-27" width="54" height="54" rx="7" fill="#73828b" stroke="none"/>`).join("") +
        board.pads.map((p,i) => `<g transform="${xy(p)}" stroke="${colors[i]}" fill="${colors[i]}">
          <rect x="-24" y="-24" width="48" height="48" rx="11" stroke-dasharray="5 6" fill-opacity=".1"/>
          <path d="M3-14L-9 2H0L-3 14 9-2H0Z" stroke-width="1"/></g>`).join("") +
        colors.map(c => `<g class="robot" color="${c}"><use href="#bot" transform="scale(1.23)"/></g>`).join("");
      bots = field.querySelectorAll(".robot");
      controls.replaceChildren();
      Object.entries(moves).forEach(([key,[,,arrow]]) => {
        const b = button(arrow, () => move(key));
        b.dataset.move = key;
        b.setAttribute("aria-label", key.slice(5));
      });
      undo = button("Undo", back);
      button("Reset", build);
      draw();
    }
    function draw() {
      const positions = history.at(-1);
      const count = history.length - 1;
      right.textContent = `${count} moves · Goal ${board.par}`;
      undo.disabled = count === 0;
      bots.forEach((bot,i) => bot.setAttribute("transform", xy(positions[i])));
      solved = positions.every((p,i) => same(p,board.pads[i]));
      if (!solved) { hint.textContent = goal; return; }
      hint.textContent = count === board.par ? "Perfect sync! Both robots docked in the fewest moves." : "Both robots docked!";
      controls.replaceChildren();
      const last = level === levels.length - 1;
      button(last ? "See results" : "Next level", () => {
        total += count;
        if (last) finish(`4 levels in ${total} moves`, total === 31 ? "Perfect teamwork!" : "Can you do it in 31 moves?");
        else { level++; build(); }
      }, true).focus();
      button("Retry level", build);
    }
    function back() {
      if (solved || history.length < 2) return;
      history.pop();
      draw();
    }
    function move(key) {
      if (solved) return;
      const [dx,dy] = moves[key];
      const pair = history.at(-1);
      const next = pair.map(p => {
        const to = [p[0]+dx, p[1]+dy];
        if (to[0]<0 || to[0]>=8 || to[1]<0 || to[1]>=5 || board.walls.some(w=>same(w,to))) return p;
        return to;
      });
      if (same(next[0],next[1]) || next.every((p,i)=>same(p,pair[i]))) return;
      history.push(next);
      draw();
    }
    listen(document, "keydown", e => {
      if (e.repeat || !Object.hasOwn(moves,e.key)) return;
      e.preventDefault();
      move(e.key);
    });
    listen(field, "pointerdown", e => {
      swipe = [e.clientX,e.clientY];
      field.setPointerCapture(e.pointerId);
    });
    listen(field, "pointerup", e => {
      if (!swipe) return;
      const dx = e.clientX-swipe[0], dy = e.clientY-swipe[1];
      swipe = null;
      if (Math.max(Math.abs(dx),Math.abs(dy)) < 12) return;
      move(Math.abs(dx)>Math.abs(dy) ? (dx>0?"ArrowRight":"ArrowLeft") : (dy>0?"ArrowDown":"ArrowUp"));
    });
    build();
  }

  function victoryArt() {
    const art = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    art.setAttribute("class", "run-victory");
    art.setAttribute("viewBox", "0 0 300 176");
    art.setAttribute("aria-hidden", "true");
    art.innerHTML = `
      <ellipse cx="133" cy="155" rx="45" ry="4" stroke="none" fill="#e3edf1"/>
      <g class="victory-sparks" stroke-width="4">
        <path stroke="#eaaa2d" d="M65 57v16m-8-8h16m155 42v12m-6-6h12M106 34l-5-9"/>
        <path stroke="#52a9c8" d="M79 107l-6 9m164-59 8-7m-52-21 6-7"/>
        <path stroke="#358a77" d="M229 67v14m-7-7h14M46 99l-8-2m148 41 5 5"/>
      </g>
      <g transform="translate(133 153) scale(1.55)">
        <g class="victory-jump">
          <path d="M-8-15v14h-6M4-15v14h6"/>
          <use href="#runner"/>
          <g transform="translate(14 -19)">
            <g class="victory-arm">
              <path d="M0 0l10-4 10-13"/>
              <g transform="translate(20 -17)">
                <g class="victory-cup" stroke="#bc7311" stroke-width="1.8">
                  <path d="M-9-21h-6q0 10 10 10m14-10h6q0 10-10 10"/>
                  <path d="M-10-24h20Q9-9 2-7v5l5 2v2H-7V0l5-2v-5Q-9-9-10-24Z" fill="#ffcd47"/>
                  <path d="M0-22l1.6 3.6 4 .4-3 2.7.9 4L0-13.5l-3.5 2.2.9-4-3-2.7 4-.4Z" fill="white" stroke="none"/>
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>`;
    return art;
  }

  function offerArt() {
    const art = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    art.setAttribute("class", "offer-art");
    art.setAttribute("viewBox", "0 0 300 150");
    art.setAttribute("aria-hidden", "true");
    const colors = ["#229674", "#efa72b", "#4ba6cf", "#f58468", "#9071cc"];
    const ribbons = Array.from({length: 28}, (_, i) => {
      const side = i % 2 ? 1 : -1;
      const dx = side * (55 + Math.random() * 85);
      const dy = -35 - Math.random() * 56;
      return `<path class="ribbon" d="M-2-5q4 2 2 5t2 5" stroke="${colors[i % colors.length]}"
        style="--dx:${dx}px;--dy:${dy}px;--spin:${side * (240 + Math.random()*360)}deg;
               animation-delay:${i*14}ms;animation-duration:${1.3 + Math.random()*.6}s"/>`;
    });
    art.innerHTML = `
      <ellipse cx="150" cy="136" rx="44" ry="4" stroke="none" fill="#e2f2eb"/>
      <g transform="translate(150 100)" stroke-width="4">${ribbons.join("")}</g>
      <g stroke="#218164">
        <path d="M110 77l36-26q4-3 8 0l36 26v42h-80Z" fill="#bde9d9"/>
        <g class="offer-letter">
          <rect x="120" y="38" width="60" height="69" rx="5" fill="white"/>
          <path d="M150 48l4.5 9 10 1.5-7.3 7 1.8 10-9-4.7-9 4.7 1.8-10-7.3-7 10-1.5Z"
                fill="#ffca50" stroke="#e99c24" stroke-width="2"/>
        </g>
        <path d="M110 77l40 25 40-25v42q0 6-6 6h-68q-6 0-6-6Z" fill="#e1f6ed"/>
        <path d="M113 123l29-26m16 0 29 26"/>
      </g>
      <g class="victory-sparks">
        <path d="M86 52v12m-6-6h12m123 30v10m-5-5h10" stroke="#eaaa2d"/>
        <path d="M202 46l6-7M86 95l-7 6" stroke="#52a9c8"/>
      </g>`;
    return art;
  }

  function timed(kind, {field, hint, left, right, button, finish}) {
    const running = kind === "run";
    const hurdleLimit = 10;
    let spawned = 0;
    let active = false, elapsed = 0, last = 0, points = 0, next = 0;
    let objects = [], height = 0, speed = 0, basket = 240;
    const held = new Set();
    hint.textContent = running
      ? `Tap or press Space to jump. Clear all ${hurdleLimit} hurdles to win!`
      : "Move with your mouse, finger or arrow keys. Each green letter adds one offer. Each red letter takes one away.";
    const toggle = button("Start", () => play(!active), true);

    function play(go) {
      active = go;
      toggle.textContent = go ? "Pause" : "Resume";
      last = performance.now();
      cancelAnimationFrame(animation);
      if (active) animation = requestAnimationFrame(frame);
      else held.clear();
    }
    function action() {
      if (!active) play(true);
      if (running && height === 0) speed = 615;
    }
    function move(e) {
      const rect = field.getBoundingClientRect();
      basket = Math.max(40, Math.min(440, 480*(e.clientX - rect.left)/rect.width));
    }
    listen(field, "pointerdown", e => {
      if (!running) { field.setPointerCapture(e.pointerId); move(e); }
      action();
    });
    if (!running) listen(field, "pointermove", move);
    listen(document, "keydown", e => {
      if (e.key === " " || e.key === "ArrowUp") {
        e.preventDefault();
        if (!e.repeat) action();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        held.add(e.key);
      }
    });
    listen(document, "keyup", e => held.delete(e.key));
    listen(document, "visibilitychange", () => { if (document.hidden && active) play(false); });

    const hurdleNames = {
      DDL: "deadline", Exam: "exam", Rebuttal: "rebuttal",
      Revise: "revision", Defense: "defense", Interview: "interview"
    };
    const hurdleWidth = 86;
    // The opening DDL counts toward the first set of six.
    const labels = Object.keys(hurdleNames).filter(label => label !== "DDL");
    function run(dt) {
      // Integrate the jump in pixels and seconds, with a fixed floor at y = 234.
      const pace = Math.min(430, 220 + elapsed*5);
      height = Math.max(0, height + speed*dt - 780*dt*dt);
      speed = height ? speed - 1560*dt : 0;
      if (spawned < hurdleLimit && elapsed >= next) {
        if (!labels.length) labels.push(...Object.keys(hurdleNames));
        const [label] = labels.splice(Math.floor(Math.random()*labels.length), 1);
        objects.push({x: 490, label});
        spawned++;
        next = elapsed + 1.13 + Math.random()*.7;
      }
      for (const block of objects) {
        block.x -= pace*dt;
        if (height < 41 && block.x < 101 && block.x + hurdleWidth > 74) {
          finish(`${points} / ${hurdleLimit} hurdles cleared`,
            "The " + hurdleNames[block.label] + " caught you after " + elapsed.toFixed(1) + " seconds.");
          return false;
        }
        if (!block.passed && block.x + hurdleWidth <= 74) {
          block.passed = true;
          points++;
          if (points === hurdleLimit) {
            finish("You did it!", `${points} / ${hurdleLimit} hurdles cleared in ${elapsed.toFixed(1)} seconds.`, victoryArt());
            return false;
          }
        }
      }
      objects = objects.filter(item => item.x > -hurdleWidth - 2);
      return true;
    }

    function collect(dt) {
      const dx = Number(held.has("ArrowRight")) - Number(held.has("ArrowLeft"));
      basket = Math.max(40, Math.min(440, basket + dx*410*dt));
      if (elapsed >= next && elapsed < 28.6) {
        objects.push({x: 28 + Math.random()*424, y:-15, good: Math.random()>.29});
        next = elapsed + .77 - .012*elapsed;
      }
      objects = objects.filter(letter => {
        letter.y += dt*(137 + 3*elapsed);
        if (letter.y < 239) return true;
        if (Math.abs(letter.x-basket)<46) points += letter.good ? 1 : -1;
        return false;
      });
      if (elapsed >= 30) {
        finish(offerCount(), "Your 30 seconds are up!", offerArt());
        return false;
      }
      return true;
    }

    function offerCount() {
      return points + (Math.abs(points) === 1 ? " offer" : " offers");
    }

    function draw() {
      left.textContent = running ? `Hurdles ${points} / ${hurdleLimit}` : offerCount();
      right.textContent = (running ? Math.floor(elapsed) : Math.ceil(30-elapsed)) + " s";
      if (running) {
        const step = height ? 10 : Math.sin(21*elapsed)*8;
        field.innerHTML = `<path d="M10 235H470" stroke="#b7c4ca" stroke-width="2"/>
          <g transform="translate(88 ${234-height})">
            <use href="#runner" y="-2"/>
            <path d="M-8-14l${-step} 12h-6M4-14l${step} 12h6"/>
          </g>` + objects.map(b=>`<g transform="translate(${b.x} 192)">
            <rect width="${hurdleWidth}" height="42" rx="5" fill="white" stroke="#3887aa"/>
            <text x="${hurdleWidth/2}" y="27" font-size="16" fill="#267fa5">${b.label}</text>
          </g>`).join("");
      } else {
        // SVG paints in document order. Keep the opaque basket in front of falling labels.
        field.innerHTML = objects.map(o=>`<g transform="translate(${o.x} ${o.y})" color="${o.good ? "#168360":"#ca4842"}">
            <use href="#mail"/><text y="29" font-size="15" fill="currentColor">${o.good ? "+1":"−1"}</text>
          </g>`).join("") + `<use href="#basket" x="${basket}" y="253"/>`;
      }
    }
    function frame(now) {
      const dt = Math.min(.05, (now-last)/1000);
      last = now;
      elapsed += dt;
      if (running ? run(dt) : collect(dt)) {
        draw();
        animation = requestAnimationFrame(frame);
      }
    }
    if (running) {
      objects.push({x:352,label:"DDL"});
      spawned = 1;
    } else objects.push({x:150,y:58,good:true},{x:340,y:122,good:false});
    next = running ? 1.1 : .45;
    draw();
  }
})();
