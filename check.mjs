// node check.mjs  -- size, offline, ASCII and solvability checks. Node >= 18, no deps.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) fails++; };

// 1. size of everything except .git
const walk = d => readdirSync(d).filter(f => f !== '.git').reduce((t, f) => {
  const p = join(d, f), s = statSync(p); return t + (s.isDirectory() ? walk(p) : s.size);
}, 0);
const html = readFileSync('index.html'), total = walk('.');
console.log(`index.html ${html.length} bytes | repo ${total} bytes (limit 102,400, target 90,000)`);
ok(total <= 90000, 'repo under 90,000 bytes');
ok(html.length <= 60000, 'index.html under 60,000 bytes');

// 2. pure ASCII
ok(html.every(b => b < 128), 'index.html is pure ASCII');

// 3. nothing leaves the file
const text = html.toString('latin1');
for (const bad of ['http://', 'https://', '//cdn', '@import', 'fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'eval(', 'innerHTML'])
  ok(!text.includes(bad), `no "${bad}"`);
ok(!/\ssrc=/i.test(text), 'no src= attributes');

// 4. run the core block in a sandbox
const core = text.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
const ctx = {}; vm.createContext(ctx); vm.runInContext(core + ';this.Core=Core;', ctx);
const Core = ctx.Core, enc = s => Uint8Array.from(s, c => c.charCodeAt(0));
const build = b => Core.repair(Core.buildLevel(b, Core.classify(b)));

// classify fixture
const fx = '<p>hi<!-- c --></p><style>a{b:c}/* x */</style><script>var a="//";// y\n</script>';
const sec = Core.classify(enc(fx)), sAt = s => sec[fx.indexOf(s)];
ok(sAt('hi') === 0 && sAt(' c ') === 3 && sAt('a{') === 1 && sAt(' x ') === 3 && sAt('var') === 2 && sAt('"//"') === 2 && sAt(' y') === 3 && sAt('</script') === 0, 'classify sectors on fixture');

// a. the game's own level
const self = enc(text), r = build(self);
let hz = 0; for (let i = 0; i < self.length; i++) hz += (r.level.top[i] !== 0) + (r.level.bot[i] !== 0);
ok(Core.solvable(r.level), `self level solvable (${r.repairs} repairs, ${hz} hazards left)`);

// b. 200 random streams
let all = true, seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
for (let t = 0; t < 200; t++) { const b = new Uint8Array(2048 + (rnd() * 18432 | 0)).map(() => rnd() * 256 | 0); if (!Core.solvable(build(b).level)) all = false; }
ok(all, '200 random streams solvable after repair');

// c. adversarial
ok(Core.solvable(build(enc('{}()[]<>=-+|'.repeat(800))).level), 'adversarial bracket/operator stream solvable');

// d. determinism
const r2 = build(self);
ok(Buffer.compare(Buffer.from(r.level.top), Buffer.from(r2.level.top)) === 0 && Buffer.compare(Buffer.from(r.level.bot), Buffer.from(r2.level.bot)) === 0, 'deterministic');

// e. the checker is not a stub
const imp = { top: new Uint8Array(200), bot: new Uint8Array(200) }; imp.top.fill(1, 100, 120); imp.bot.fill(1, 100, 120);
ok(!Core.solvable(imp), 'impossible level rejected');

// M4 bot: follow the DP's flip schedule through the real step() at 60 Hz
function bot(L, flips) {
  let s = Core.spawn(0), fi = 0, steps = 0;
  while (!s.done && !s.dead && steps++ < 1e7) {
    const press = s.tr < 0 && fi < flips.length && Math.floor(s.x) === flips[fi];
    if (press) fi++;
    s = Core.step(s, press, L, 1 / 60);
  }
  return s;
}
const end = bot(r.level, Core.solution(r.level));
ok(end.done && !end.dead, `bot runs the whole self level with zero deaths (${self.length} columns)`);
let rb = true; seed = 99;
for (let t = 0; t < 30; t++) { const L = build(new Uint8Array(3000 + (rnd() * 9000 | 0)).map(() => rnd() * 256 | 0)).level, e = bot(L, Core.solution(L)); if (!e.done || e.dead) rb = false; }
ok(rb, 'bot clears 30 random levels');
ok(bot(r.level, []).dead, 'holding still dies');

// storage validator
ok(Core.validSave({ v: 1, kb: 3, deaths: 2, best: null, done: false, muted: true }) && !Core.validSave({ v: 2 }) && !Core.validSave('x') && !Core.validSave({ v: 1, kb: -1, deaths: 0, best: null, done: false, muted: false }), 'save validator');

console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
process.exit(fails ? 1 : 0);
