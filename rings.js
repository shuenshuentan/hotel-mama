// Works out every notification for the next two weeks, so the server only has to look at the clock.
// It follows the same rules as the app: ring at the time, 10 minutes later, then 50 minutes after that.
// Self-care rings once. No molestar and work's closing time are respected.
const DAYS_AHEAD = 14;

export function rings(S, dayStart, from = Date.now()) {
  const out = [];
  const work = (day) => ![0, 6].includes(dayStart(day).getDay());
  const push = (i, day, min, n) => {
    if (min >= 1440) return;
    if (i.work && day === 0 && (S.closed || min >= S.shut)) return;
    if (i.work && day > 0 && work(day) && min >= S.shutAt) return;
    if (day === 0 && S.quiet && !i.must && min < S.quiet) { if (n) return; min = S.quiet + 5; }
    const d = dayStart(day); d.setHours(0, min, 0, 0);
    if (d.getTime() > from) out.push({ at: d.getTime(), title: ['Ring, ring. Es la hora.', 'Otra vez nosotros.', 'Last call.'][n], body: i.title, tag: 'i' + (i.cid || i.id) });
  };
  const series = (i, day, t) => (i.care ? [0] : [0, 10, 60]).forEach((x, n) => push(i, day, t + x, n));
  for (const i of S.items) {
    if (i.done || i.time == null) continue;
    if (i.day === 0) {
      if (i.ringAt != null) {
        const left = i.care || i.rings >= 2 ? [0] : i.rings === 1 ? [0, 50] : [0, 10, 60];
        left.forEach((x, n) => push(i, 0, i.ringAt + x, Math.min(2, i.rings + n)));
      }
      if (i.work) { let d = 1; while (!work(d)) d++; push(i, d, 480, 0); }
    } else if (i.day <= DAYS_AHEAD) series(i, i.day, i.time);
    if (i.rep) {
      const step = i.rep === 'daily' ? 1 : 7;
      for (let d = i.day + step; d <= DAYS_AHEAD; d += step) series(i, d, i.time);
    }
    if (i.cid === 'water') for (let d = i.day; d <= DAYS_AHEAD; d++) if (i.time < 900 && (d > 0 || S.now < 900)) push(i, d, 900, 0);
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 400);
}
