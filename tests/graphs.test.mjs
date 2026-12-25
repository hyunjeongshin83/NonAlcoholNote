import test from "node:test";
import fs from "node:fs"; import assert from "node:assert/strict";
const h = fs.readFileSync(new URL("../NonAlcohol_app.html", import.meta.url), "utf8");
const src = h.slice(h.indexOf("var NTrend = (function(){"), h.indexOf("  function renderGraphs(now){"));
const NTrend = new Function(src + "; return NTrend;")();
const at = (d, hh = 12) => new Date(2026, 11, d, hh).getTime(), now = at(23, 15);
const g = (b, n) => b === "소주" ? 6.7 * n : null;
test("4주 그래프: 날짜별 마심·넘김·알코올 g·갈망 · 맥박은 그날 마지막 값 · 전날 마심/안 마심/모름", () => {
const logs = [{t: at(20, 21), kind: "drink", bev: "소주", cups: 3, cr: 8}, {t: at(20, 9), kind: "urge", cr: 4}, {t: at(21, 20), kind: "drink", bev: null, cups: 2}];
const pul = [{k:"pulse", t: at(21, 7), hr: 80, rest: 66}, {k:"pulse", t: at(21, 8), hr: 82, rest: 68}, {k:"pulse", t: at(21, 9), hr: 90, rest: null}, {k:"pulse", t: at(19, 7), hr: 70, rest: 58}];
const d = NTrend.daily(logs, pul, now, 7, g, at(18, 0) - 12*36e5);
assert.equal(d.length, 7); assert.equal(d[6].key, "2026-12-23");
const d20 = d.find(x => x.key === "2026-12-20"), d21 = d.find(x => x.key === "2026-12-21"), d22 = d.find(x => x.key === "2026-12-22");
assert.equal(d20.drink, 1); assert.equal(d20.urge, 1); assert.equal(d20.g, 20.1); assert.equal(d20.cr, 6);
assert.equal(d21.rest, 68, "안정 시 맥박이 빠진 나중 읽기가 앞선 값을 지우지 않음"); assert.equal(d21.hr, 90, "평균 맥박은 그날 마지막 값"); assert.equal(d21.prev, "drank"); assert.equal(d21.unk, 1); assert.equal(d22.prev, "drank");
assert.equal(d.find(x => x.key === "2026-12-19").prev, "dry");
assert.equal(d[0].prev, null, "기록 시작 전 날은 모름");
assert.equal(NTrend.compare(d, "rest").ok, false);
assert.match(NTrend.barsSvg(d, "x"), /<rect /); assert.match(NTrend.lineSvg(d, "rest", null, null, "y", true), /<rect /);
assert.equal(NTrend.lineSvg(d, "nothing", null, null, "z", true), "");
});

test("심박 변이: 그날 마지막 값 · 전날 마심/안 마심으로 나눠 평균 (판정 없음)", () => {
const logs = [], pul = [];
for (let d = 10; d <= 22; d++) { if (d % 2 === 0) logs.push({t: at(d, 21), kind: "drink", bev: "소주", cups: 2}); else logs.push({t: at(d, 21), kind: "urge", cr: 3}); pul.push({k:"pulse", t: at(d + 1, 7), hr: 70, rest: 60, hrv: d % 2 === 0 ? 30 : 45}); }
const d = NTrend.daily(logs, pul, now, 14, g, at(9, 0));
const c = NTrend.compare(d, "hrv");
assert.ok(c.ok); assert.equal(c.drank.mean, 30); assert.equal(c.dry.mean, 45);
});
