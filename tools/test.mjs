// node tools/test.mjs — checks when notifications go out.
import assert from 'node:assert/strict';
import { rings } from '../rings.js';
const base = new Date(2027, 0, 5); // a Tuesday
const day = (o = 0) => new Date(2027, 0, 5 + o);
const at = (o, h, m = 0) => new Date(2027, 0, 5 + o, h, m).getTime();
const S = (x) => ({ now: 450, shut: 1020, shutAt: 1020, closed: false, quiet: null, items: [], ...x });
const I = (x) => ({ id: 1, title: 'x', day: 0, done: false, rings: 0, time: 600, ringAt: 600, ...x });
const run = (s) => rings(S(s), day, at(0, 7, 30)).map((r) => r.at);
assert.deepEqual(run({ items: [I()] }), [at(0, 10), at(0, 10, 10), at(0, 11)], 'three rings, then quiet');
assert.deepEqual(run({ items: [I({ care: true })] }), [at(0, 10)], 'self-care rings once');
assert.deepEqual(run({ items: [I({ done: true })] }), [], 'done things stay quiet');
assert.deepEqual(run({ items: [I({ ringAt: null })] }), [], 'answered things stay quiet');
assert.deepEqual(run({ quiet: 620, items: [I()] }), [at(0, 10, 25), at(0, 11)], 'No molestar holds it');
assert.deepEqual(run({ quiet: 620, items: [I({ must: true })] }).length, 3, 'leaving times get through');
assert.deepEqual(run({ items: [I({ work: true, time: 1080, ringAt: 1080 })] }), [at(1, 8)], 'work after closing waits');
assert.equal(run({ items: [I({ rep: 'weekly' })] }).length, 9, 'weekly repeats for two weeks');
assert.equal(run({ items: [I({ day: 2, ringAt: null })] })[0], at(2, 10), 'later days');
assert.equal(run({ items: [I({ care: true, cid: 'water', rep: 'daily', time: 630, ringAt: 630 })] }).length, 30, 'water twice a day');
assert.equal(new Set(run({ items: [I({ care: true, cid: 'water', rep: 'daily', time: 630, ringAt: 630 })] })).size, 30, 'never twice at once');
console.log('all good');
