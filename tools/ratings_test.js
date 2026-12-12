// The stars the player sees must match the champion's real numbers (tools/champion_ratings.js): node tools/ratings_test.js
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); } };
const { rate, ids } = require('./champion_ratings.js'); require('../data/contracts.js'); require('../src/enemy.js'); require('../src/save.js'); require('../data/lab.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
let last = 0;
ids.forEach(id => { const e = window.BTK.LAB.champ.find(x => x.id === id), r = rate(id), want = ['str', 'def', 'spd', 'diff'];
  ok(e && want.every(k => e.ratings[k] === r[k]), id + ': stars ' + want.map(k => e.ratings[k]).join('/') + ' match the numbers ' + want.map(k => r[k]).join('/'));
  ok(e.ratings.diff >= last, id + ': never easier than the champion before'); last = e.ratings.diff; });
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
