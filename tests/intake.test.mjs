// 탄산음료·단 것·맥박 기록 (intake.js).  실행: node --test tests/intake.test.mjs
import test from "node:test"; import assert from "node:assert/strict"; import { createRequire } from "node:module";
const I = createRequire(import.meta.url)("../intake.js");
const T = new Date(2026, 11, 21, 21, 0).getTime();

test("더하면 최신이 앞이고, 옛 값·이상한 값은 버린다", () => {
  let s = I.clean(null); assert.deepEqual(s, { v: 1, items: [] });
  s = I.add(s, { t: T, k: "soda" }, 0.1).state; s = I.add(s, { t: T + 60000, k: "sugar" }, 0.2).state;
  assert.deepEqual(s.items.map(x => x.k), ["sugar", "soda"]);
  assert.equal(I.add(s, { t: T, k: "beer" }).item, null, "모르는 종류");
  assert.equal(I.add(s, { t: "x", k: "soda" }).item, null, "시각 없음");
  const c = I.clean({ items: [{ id: "<b>", t: T, k: "soda" }, { t: T, k: "pulse", hr: 999 }, null] });
  assert.equal(c.items.length, 1); assert.match(c.items[0].id, /^[a-z0-9]+$/, "id 에 HTML 이 들어가지 않는다");
});

test("종류별로 하루·7일 개수를 센다", () => {
  let s = I.clean(null);
  for (const [dt, k] of [[0, "soda"], [1, "soda"], [2, "sugar"], [-3 * 86400000, "soda"], [-9 * 86400000, "sugar"]]) s = I.add(s, { t: T + dt, k }, Math.random()).state;
  const day = new Date(2026, 11, 21).getTime();
  assert.deepEqual(I.counts(s, day), { soda: 2, sugar: 1, pulse: 0, breath: 0 });
  assert.deepEqual(I.counts(s, day - 6 * 86400000), { soda: 3, sugar: 1, pulse: 0, breath: 0 });
});

test("셸의 헬스커넥트 요약을 맥박 기록으로 — 값이 없거나 오류면 만들지 않는다", () => {
  const it = I.fromHealth({ hrAvg: 72, hrN: 35, restHr: 64, at: T, steps: 100 }, T + 5);
  assert.deepEqual(it, { t: T, k: "pulse", hr: 72, hrN: 35, rest: 64 });
  assert.equal(I.fromHealth({ hrAvg: null, hrN: 0 }, T), null);
  assert.equal(I.fromHealth({ error: "no-permission" }, T), null);
  assert.equal(I.fromHealth(null, T), null);
  const s = I.add(I.clean(null), it).state;
  assert.equal(I.label(s.items[0]), "맥박 72회/분 (최근 6시간 평균 · 35번 잼) · 안정 시 64회/분");
  assert.equal(I.label({ k: "soda" }), "탄산음료");
});

test("합치기는 같은 id 를 한 번만 두고, 지우기는 하나만 뺀다", () => {
  const a = I.add(I.clean(null), { id: "aaaa1", t: T, k: "soda" }).state;
  const b = I.add(a, { id: "bbbb1", t: T + 1, k: "sugar" }).state;
  const m = I.merge(a, b); assert.deepEqual(m.items.map(x => x.id), ["bbbb1", "aaaa1"]);
  assert.deepEqual(I.remove(m, "aaaa1").items.map(x => x.id), ["bbbb1"]);
});

test("한도는 최근 500개", () => {
  let s = I.clean(null); const items = [];
  for (let i = 0; i < 520; i++) items.push({ id: "z" + i.toString(36).padStart(4, "0"), t: T + i, k: "soda" });
  s = I.clean({ items }); assert.equal(s.items.length, 500); assert.equal(s.items[0].t, T + 519);
});

test("심박 변이는 있을 때만 남고 옛 기록은 그대로 읽힌다", () => {
  const a = I.fromHealth({ hrAvg: 72, hrN: 3, restHr: 64, hrvAvg: 38, at: 1e12 }, 1e12);
  assert.equal(a.hrv, 38);
  const s = I.add(I.clean(null), a).state; assert.equal(s.items[0].hrv, 38); assert.match(I.label(s.items[0]), /심박 변이 38ms/);
  const old = I.clean({ v: 1, items: [{ id: "abcd", t: 1e12, k: "pulse", hr: 70, hrN: 2, rest: 60 }] });
  assert.equal("hrv" in old.items[0], false); assert.doesNotMatch(I.label(old.items[0]), /심박 변이/);
});

test("음주 측정기 숫자: 적은 그대로(소수 셋째 자리) · 범위 밖은 버림 · 판정 말 없음", () => {
  const a = I.add(I.clean(null), { t: 1e12, k: "breath", bac: 0.0304 });
  assert.equal(a.item.bac, 0.03); assert.equal(I.label(a.item), "음주 측정기 0.030% (적은 숫자)");
  assert.equal(I.add(I.clean(null), { t: 1e12, k: "breath", bac: 0.9 }).item, null);
  assert.equal(I.add(I.clean(null), { t: 1e12, k: "breath", bac: "x" }).item, null);
  assert.equal(I.counts(a.state, 0).breath, 1);
  assert.doesNotMatch(I.label(a.item), /안전|괜찮|운전 가능|정상/);
});

test("fromBand: 블루투스 심박 센서로 1분 잰 값 → 맥박 기록 (src band · 범위 밖 값은 뺌)", () => {
  const it = I.fromBand([70, 72, 74, 0, 400], 1798600000000);
  assert.deepEqual(it, { t: 1798600000000, k: "pulse", hr: 72, hrN: 3, src: "band" });
  assert.equal(I.fromBand([70], 1), null);
  const a = I.add(I.clean(null), it, 0.5);
  assert.equal(a.item.src, "band");
  assert.match(I.label(a.item), /블루투스 센서로 1분 · 3번 잼/);
  const old = I.add(I.clean(null), { t: 5, k: "pulse", hr: 60, hrN: 4, src: "weird" }, 0.5).item;
  assert.equal(old.src, undefined);
});
