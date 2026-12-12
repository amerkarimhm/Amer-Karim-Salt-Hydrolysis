import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const H = require('../lib.js');
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test('a strong acid and a strong base salt is neutral', () => {
  const r = H.classify('nacl');
  assert.equal(r.type, 'neutral');
  assert.equal(r.typeAr, 'متعادل');
  near(H.saltSolution({ id: 'nacl', c: 0.1 }).pH, 7);
});

test('the salt of a weak acid is basic', () => {
  const r = H.classify('acetate');
  assert.equal(r.type, 'basic');
  assert.match(r.reason, /OH/);
  assert.equal(H.classify('carbonate').type, 'basic');
});

test('the salt of a weak base is acidic', () => {
  const r = H.classify('ammonium');
  assert.equal(r.type, 'acidic');
  assert.match(r.reason, /H/);
});

test('both weak leaves the stronger side to decide', () => {
  assert.equal(H.classify('nh4acetate').type, 'compare');
  assert.equal(H.solutionType('nh4acetate', 1.8e-5, 1.8e-5), 'neutral');
  assert.equal(H.solutionType('nh4acetate', 1.8e-5, 1.8e-4), 'basic');
  assert.equal(H.solutionType('nh4acetate', 1.8e-4, 1.8e-5), 'acidic');
  assert.throws(() => H.saltSolution({ id: 'nh4acetate', c: 0.1, Ka: 1.8e-5, Kb: 1.8e-4 }), /نموذجًا مختلفًا/);
  assert.throws(() => H.saltSolution({ id: 'nh4acetate', c: 0.1, Ka: 1.8e-5, Kb: 1.8e-5 }), /نموذجًا مختلفًا/);
});

test('the hydrolysis constant is Kw over Ka for a basic salt', () => {
  near(H.kh(1.8e-5), 1e-14 / 1.8e-5);
  const r = H.saltSolution({ id: 'acetate', c: 0.1, Ka: 1.8e-5 });
  near(r.Kh, 1e-14 / 1.8e-5);
  near(r.Kh, 5.555555555555555e-10);
});

test('the degree of hydrolysis and the pH of sodium acetate', () => {
  const r = H.saltSolution({ id: 'acetate', c: 0.1, Ka: 1.8e-5 });
  near(r.degree, Math.sqrt(r.Kh / 0.1));
  near(r.degree, 7.453559924999299e-5);
  near(r.ionConc, 7.453559924999299e-6);
  near(r.checkIonConc, r.ionConc);
  assert.equal(r.ion, 'OH');
  near(r.pOH, 5.127636252551653);
  near(r.pH, 8.872363747448347);
});

test('the pH of ammonium chloride mirrors it on the acid side', () => {
  const r = H.saltSolution({ id: 'ammonium', c: 0.1, Kb: 1.8e-5 });
  assert.equal(r.ion, 'H');
  near(r.pH, 5.127636252551653);
  assert.ok(r.pH < 7);
});

test('carbonate is only classified and never solved with the one-ion model', () => {
  assert.equal(H.classify('carbonate').type, 'basic');
  assert.throws(() => H.saltSolution({ id: 'carbonate', c: 0.1, Ka: 4.7e-11 }), /أكثر من اتزان/);
});

test('approximation rejects water-dominated solutions and excessive hydrolysis', () => {
  assert.throws(() => H.saltSolution({ id: 'acetate', c: 1e-12, Ka: 1.8e-5 }), /لا يصلح التقريب/);
  assert.throws(() => H.saltSolution({ id: 'acetate', c: 0.0001, Ka: 1.8e-5 }), /لا يصلح التقريب/);
  assert.throws(() => H.saltSolution({ id: 'ammonium', c: 0.1, Kb: 1e-12 }), /لا يصلح التقريب/);
  assert.throws(() => H.dilute({ id: 'acetate', c1: 0.1, c2: 1e-12, Ka: 1.8e-5 }), /لا يصلح التقريب/);
});

test('a neutral salt hydrolyses not at all', () => {
  const r = H.saltSolution({ id: 'kno3', c: 0.05 });
  assert.equal(r.Kh, 0);
  assert.equal(r.degree, 0);
  assert.equal(r.ionConc, 0);
  near(r.pH, 7);
});

test('dilution raises the degree of hydrolysis and pulls the pH toward 7', () => {
  const q = H.dilute({ id: 'acetate', c1: 0.1, c2: 0.01, Ka: 1.8e-5 });
  near(q.factor, 10);
  near(q.degreeRatio, Math.sqrt(10));
  assert.ok(q.second.degree > q.first.degree);
  assert.ok(q.movesTowardSeven);
  near(q.second.pH, 8.372363747448347);
});

test('diluting a neutral salt changes nothing', () => {
  const q = H.dilute({ id: 'nacl', c1: 0.1, c2: 0.001 });
  assert.equal(q.degreeRatio, 1);
  assert.equal(q.movesTowardSeven, false);
  near(q.second.pH, 7);
});

test('every salt in the list carries its Arabic name and formula', () => {
  const list = H.list();
  assert.ok(list.length >= 6);
  const seen = new Set();
  for (const s of list) {
    assert.ok(s.ar && s.ar.length > 3, `missing Arabic name for ${s.id}`);
    assert.ok(s.formula, `missing formula for ${s.id}`);
    assert.ok(!seen.has(s.id), `duplicate id ${s.id}`);
    seen.add(s.id);
  }
});

test('the refusals carry their Arabic messages', () => {
  assert.throws(() => H.classify('sugar'), /مش في جدول الأملاح/);
  assert.throws(() => H.saltSolution({ id: 'acetate', c: 0, Ka: 1.8e-5 }), /التركيز لازم يكون أكبر من صفر/);
  assert.throws(() => H.saltSolution({ id: 'acetate', c: 0.1, Ka: 0 }), /ثابت تفكك الحمض لازم يكون أكبر من صفر/);
  assert.throws(() => H.saltSolution({ id: 'ammonium', c: 0.1 }), /ثابت تفكك القاعدة لازم يكون أكبر من صفر/);
  assert.throws(() => H.saltSolution({ id: 'acetate', c: 0.1, Ka: 'x' }), /قيمة غير صالحة/);
  assert.throws(() => H.kh(0), /ثابت التفكك لازم يكون أكبر من صفر/);
  assert.throws(() => H.dilute({ id: 'acetate', c1: 0.01, c2: 0.1, Ka: 1.8e-5 }), /التخفيف لازم يكون لتركيز أقل من الأول/);
  assert.throws(() => H.dilute({ id: 'acetate', c1: 0.1, c2: 0.1, Ka: 1.8e-5 }), /التخفيف لازم يكون لتركيز أقل من الأول/);
});

test('the library loads in a bare context with no module', () => {
  const src = readFileSync(new URL('../lib.js', import.meta.url), 'utf8');
  const sandbox = { self: {} };
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  assert.equal(typeof sandbox.Hydrolysis.saltSolution, 'function');
  near(sandbox.Hydrolysis.saltSolution({ id: 'acetate', c: 0.1, Ka: 1.8e-5 }).pH, 8.872363747448347);
});

test('no id appears twice on the page', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const seen = new Set();
  for (const id of ids) {
    assert.ok(!seen.has(id), `duplicate id ${id}`);
    seen.add(id);
  }
});

test('the page loads the same library and does not carry the salts itself', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /<script src="lib\.js\?v=\d+[a-z]?"><\/script>/);
  assert.match(page, /Hydrolysis\.classify/);
  assert.match(page, /Hydrolysis\.saltSolution/);
  assert.match(page, /Hydrolysis\.dilute/);
  assert.match(page, /Hydrolysis\.list/);
  const inline = page.split('<script>')[1] || '';
  assert.doesNotMatch(inline, /Math\.sqrt/);
  assert.doesNotMatch(inline, /CH3COONa/);
});
