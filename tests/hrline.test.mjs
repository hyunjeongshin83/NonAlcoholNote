import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const H = require("../hrline.js");
const now = Date.UTC(2026, 11, 25, 11, 0, 0);

test("하루 보기: 24시간 · 5분 칸", () => {
  const r = H.range("day", now);
  assert.equal(r.to - r.from, 86400000); assert.equal(r.bin, 300000);
  assert.equal(H.range("week", now).bin, 3600000);
});

test("범위 밖·말이 안 되는 값은 버림", () => {
  const r = H.range("day", now);
  const c = H.clean([[now - 1000, 70], [now - 2 * 86400000, 70], [now - 500, 400], ["x", 70], [now - 3000, 65]], r.from, r.to, 25, 250);
  assert.deepEqual(c.map(p => p[1]), [65, 70]);
});

test("기록 표시: 술은 첫 글자, 탄산·단 것은 탄·단 · 넘긴 기록·맥박은 표시 안 함", () => {
  const m = H.markers([{ t: now - 1000, kind: "drink", bev: "소주" }, { t: now - 2000, kind: "urge" }, { t: now - 3000, kind: "drink", bev: "맥주(500cc)" }],
    [{ t: now - 4000, k: "soda" }, { t: now - 5000, k: "sugar" }, { t: now - 6000, k: "pulse" }], now - 86400000, now);
  assert.deepEqual(m.map(x => x.label), ["단", "탄", "맥", "소"]);
});

test("그래프: 맥박은 동그라미·실선, 심박 변이는 네모·점선 · 판정 말 없음 · 분홍 없음", () => {
  const hr = [], hrv = [];
  for (let i = 0; i < 288; i++) hr.push([now - 86400000 + i * 300000, 60 + (i % 20)]);
  for (let i = 0; i < 6; i++) hrv.push([now - 86400000 + i * 4 * 3600000, 40 + i]);
  const b = H.build({ hr, hrv }, [{ t: now - 3600000, kind: "drink", bev: "소주" }], [{ t: now - 7200000, k: "soda" }], "day", now);
  assert.ok(b.hr.svg.includes("<circle") && !b.hr.svg.includes("stroke-dasharray=\"5 3\""));
  assert.ok(b.hrv.svg.includes("<rect") && b.hrv.svg.includes("stroke-dasharray=\"5 3\""));
  assert.ok(b.hr.svg.includes(">소<") && b.hr.svg.includes(">탄<"));
  assert.match(b.text, /맥박 288칸/); assert.match(b.text, /소주 1번/); assert.match(b.text, /탄산음료 1번/);
  assert.doesNotMatch(b.text + b.hr.svg, /위험|정상|비정상|피로|취함|coral|F6796B|pink/i);
});

test("값이 없으면 그래프 없음 · 기록 없다는 글", () => {
  const b = H.build({ hr: [], hrv: [] }, [], [], "week", now);
  assert.equal(b.hr, null); assert.equal(b.hrv, null); assert.match(b.text, /기록은 없어요/);
});

test("칸이 세 칸 넘게 비면 선을 끊음", () => {
  const b = H.build({ hr: [[now - 7200000, 70], [now - 6900000, 72], [now - 600000, 75]] }, [], [], "day", now);
  const d = b.hr.svg.match(/<path d="([^"]+)"/)[1];
  assert.equal((d.match(/M/g) || []).length, 2);
});

test("혼자 있는 값은 점을 줄여도 모두 찍힌다 (30분 간격 41개)", () => {
  const now = Date.UTC(2026, 11, 25, 23, 0, 0);
  const r = H.range("day", now);
  const hr = []; for (let i = 0; i < 41; i++) hr.push([r.from + 60000 + i * 33 * 60000, 70 + (i % 5)]);
  const out = H.build({ hr, hrv: [] }, [], null, "day", now);
  assert.equal(out.hr.stat.n, 41);
  assert.equal((out.hr.svg.match(/<circle/g) || []).length, 41);
});
