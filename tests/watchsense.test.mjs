import test from "node:test"; import assert from "node:assert/strict"; import { createRequire } from "node:module";
const req = createRequire(import.meta.url);
const S = req("../watchsense.js"), W = req("../wristgesture.js");
const H = 3600e3, T0 = 1.8e12;

test("가상 시계: 잔을 입에 가져가는 동작 4번이 감지기에서 후보 하나가 된다", () => {
  const r = W.run(S.demo(T0), S.OPT);
  assert.equal(r.count, 4); assert.equal(r.candidates.length, 1); assert.ok(r.candidates[0].n >= 2);
});

test("가상 시계: 시계를 반대로 차도(x 축 뒤집힘) 같은 후보가 나오고, 한 동작을 두 번 세지 않는다", () => {
  const flip = S.demo(T0).map((s) => ({ ...s, ax: -s.ax, ay: -s.ay }));
  const r = W.run(flip, S.OPT);
  assert.equal(r.count, 4); assert.equal(r.candidates.length, 1);
  assert.equal(W.run(flip, { ...S.OPT, dir: 1 }).candidates.length, 0, "원래 방향만 보면 못 잡음");
});

test("두 방향: 반대 방향으로 내려 쉬는 동작이 끼어도 한 방향의 마시기 동작 이음이 끊기지 않는다 (Codex #45)", () => {
  /* 50Hz · −70° 와 +70° 를 1초씩 옮겨 가며 4초씩 머묾 — 한 방향만 보면 10초 간격 동작이 이어져 후보가 나온다 */
  const s = [], rad = (d) => d * Math.PI / 180; let t = 0;
  const seg = (from, to, secs) => { for (let k = 0; k < secs * 50; k++) { const a = from + (to - from) * k / (secs * 50); s.push({ t: T0 + t, ax: 9.81 * Math.sin(rad(a)), ay: 0, az: 9.81 * Math.cos(rad(a)) }); t += 20; } };
  seg(-70, -70, 4); for (let r = 0; r < 6; r++) { seg(-70, 70, 1); seg(70, 70, 4); seg(70, -70, 1); seg(-70, -70, 4); }
  assert.ok(W.run(s, { ...S.OPT, dir: 1 }).candidates.length >= 1, "한 방향");
  assert.ok(W.run(s, S.OPT).candidates.length >= 1, "두 방향(기본)도 후보가 나온다");
});

test("꺼져 있으면 시계 후보는 받지 않고, 가상 시계(sim)는 시험용으로 받는다", () => {
  assert.equal(S.add({ on: false }, { t: T0, n: 3, src: "watch" }, T0 + 1000).item, null);
  assert.ok(S.add({ on: false }, { t: T0, n: 3, src: "sim" }, T0 + 1000).item);
  assert.ok(S.add({ on: true }, { t: T0, n: 3, src: "watch" }, T0 + 1000).item);
});

test("10분 안의 같은 흡연은 한 번만 묻고, 미래 시각·이상한 값은 받지 않는다", () => {
  let s = S.add({ on: true }, { t: T0, n: 3 }, T0).state;
  assert.equal(S.add(s, { t: T0 + 5 * 60e3, n: 4 }, T0 + 6 * 60e3).item, null);
  assert.ok(S.add(s, { t: T0 + 11 * 60e3, n: 3 }, T0 + 12 * 60e3).item);
  assert.equal(S.add(s, { t: T0 + 3 * 60e3 + 2 * H, n: 3 }, T0).item, null, "미래");
  assert.equal(S.add(s, { t: "x" }, T0).item, null);
  assert.equal(S.clean({ items: [{ t: -1 }, null, "a", { t: T0, src: "evil", ans: "maybe" }] }).items[0].src, "watch");
});

test("물음: 답하지 않은 가장 오래된 것을 12시간까지 묻고, 답하면 다음으로 넘어간다", () => {
  let s = { on: true };
  s = S.add(s, { t: T0 }, T0).state; s = S.add(s, { t: T0 + H }, T0 + H).state;
  assert.equal(S.pending(s, T0 + H).t, T0);
  s = S.answer(s, "w" + T0, "yes", T0 + H);
  assert.equal(S.pending(s, T0 + H).t, T0 + H);
  assert.equal(S.pending(s, T0 + H + 13 * H), null, "12시간이 지나면 더 묻지 않음");
  assert.equal(S.answer(s, "w" + (T0 + H), "maybe", T0).items[1].ans, null, "예·아니오만");
});

test("상담·클리닉 숫자와 CSV 줄에는 가상 시계가 빠진다", () => {
  let s = { on: true };
  s = S.add(s, { t: T0, src: "sim" }, T0).state;
  s = S.add(s, { t: T0 + H }, T0 + H).state; s = S.add(s, { t: T0 + 2 * H }, T0 + 2 * H).state; s = S.add(s, { t: T0 + 3 * H }, T0 + 3 * H).state;
  s = S.answer(s, "w" + (T0 + H), "yes", T0 + H); s = S.answer(s, "w" + (T0 + 2 * H), "no", T0 + 2 * H);
  assert.deepEqual(S.stats(s), { asked: 3, yes: 1, no: 1, open: 1 });
  assert.deepEqual(S.rows(s).map((r) => r.ans), ["마셨다고 답함", "아니라고 답함", "답하지 않음"]);
});

test("최근 200개만 남긴다", () => {
  let s = { on: true }; for (let i = 0; i < 230; i++) s = S.add(s, { t: T0 + i * H }, T0 + i * H).state;
  assert.equal(s.items.length, 200); assert.equal(s.items[0].t, T0 + 30 * H);
});

test("물음을 끄면 이미 받은 시계 물음도 메인에 띄우지 않고, 가상 시계는 그대로 묻는다", () => {
  let s = S.add({ on: true }, { t: T0 }, T0).state;
  assert.ok(S.pending(s, T0 + 1000));
  s = { ...s, on: false };
  assert.equal(S.pending(s, T0 + 1000), null);
  s = S.add(s, { t: T0 + H, src: "sim" }, T0 + H).state;
  assert.equal(S.pending(s, T0 + H).src, "sim");
});

test("12시간 지난 후보는 받지 않고, 가상 시계는 5개만 남겨 실제 물음을 밀어내지 않는다", () => {
  assert.equal(S.add({ on: true }, { t: T0 }, T0 + 13 * H).item, null);
  let s = { on: true }; for (let i = 0; i < 200; i++) s = S.add(s, { t: T0 + i * H }, T0 + i * H).state;
  for (let i = 0; i < 20; i++) s = S.add(s, { t: T0 + 200 * H + i * H, src: "sim" }, T0 + 200 * H + i * H).state;
  assert.equal(s.items.filter((x) => x.src !== "sim").length, 200); assert.equal(s.items.filter((x) => x.src === "sim").length, 5);
});

test("백업 합치기: 켜기 설정은 이 기기 것, 물음·답은 id 로 합침", () => {
  const a = S.add({ on: false }, { t: T0, src: "sim" }, T0).state;
  const b = S.answer(S.add({ on: true }, { t: T0 + H }, T0 + H).state, "w" + (T0 + H), "no", T0 + H);
  const m = S.merge(a, b); assert.equal(m.on, false); assert.equal(m.items.length, 2); assert.equal(m.items[1].ans, "no");
});

test("백업 합치기: 이 기기에서 답하지 않은 물음은 백업의 답을 받는다", () => {
  const here = S.add({ on: true }, { t: T0 }, T0).state;
  const bak = S.answer(here, "w" + T0, "yes", T0 + 1000);
  const m = S.merge(here, bak); assert.equal(m.items[0].ans, "yes");
  assert.equal(S.merge(bak, S.answer(here, "w" + T0, "no", T0)).items[0].ans, "yes", "이미 답한 것은 그대로");
});
