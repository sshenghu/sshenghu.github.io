// Identical on the page and the scoring service. Distances are in SVG units.
const physics = (() => {
  const limit = 10;
  const maxAngle = 0.35;

  function target(time, hits) {
    const phase = time * (0.92 + hits * 0.15);
    const direction = hits % 2 ? -1 : 1;
    return {
      x: 100 + direction * 60 * Math.sin(phase - 1.2),
      y: 132 + 8 * Math.cos(phase * 2)
    };
  }

  function ball(time, angle) {
    const distance = 75 + 1120 * time;
    return {
      x: 100 + distance * Math.sin(angle),
      y: 500 - distance * Math.cos(angle) + 210 * time * time
    };
  }

  // Sample a shot at fixed intervals so frame rate never changes a hit.
  function trace(start, angle, hits) {
    for (let step = 1; step <= 120; step++) {
      const time = step / 240;
      const p = ball(time, angle);
      if (p.y < -8 || p.x < -8 || p.x > 208) return { time, points: 0 };
      const t = target(start + time, hits);
      const d = Math.hypot((p.x - t.x) / 31, (p.y - t.y) / 25);
      if (d <= 1) return { time, points: 1 };
    }
    return { time: 0.5, points: 0 };
  }
  return { limit, maxAngle, target, ball, trace };
})();
if (typeof module !== "undefined") module.exports = physics;
