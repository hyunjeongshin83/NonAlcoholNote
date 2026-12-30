/* 탄산음료·단 것·맥박 기록 — 술 기록과 따로, 이 기기에만 둔다 (대표님 요청 2026-12-21).
 * 저장 키도 따로 둔다 (기록 키 nonalcohol.v1 의 이름·모양은 건드리지 않는다). 연구 자료(research.js)에는 들어가지 않는다.
 *   {v:1, items:[{id, t(ms), k:"soda"|"sugar"|"pulse", hr?(회/분), hrN?(측정 수), rest?(안정 시 맥박), hrv?(심박 변이 RMSSD ms · 2026-12-25), src?("band" = 블루투스 심박 센서로 1분 잰 것 · 2026-12-30), bac?(k:"breath" · 음주 측정기가 보여 준 숫자 % · 2026-12-25)}]}
 * 측정기 숫자는 사람이 적은 그대로만 둔다. 운전해도 되는지·괜찮은지를 말하지 않는다.
 * 맥박은 안드로이드 앱(셸)이 헬스커넥트에서 읽은 값이나, 앱이 블루투스 심박 센서에서 1분 잰 값(src:"band")만 받는다. 웹앱에서는 기기에서 읽지 않는다.
 * 숫자만 남기고 좋다·나쁘다를 말하지 않는다 (판정 문구 없음). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Intake = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var MAX = 500, KINDS = { soda: "탄산음료", sugar: "단 것", pulse: "맥박", breath: "음주 측정기" };

  function int(x, lo, hi) { x = Math.round(+x); return isFinite(x) && x >= lo && x <= hi ? x : null; }
  function cleanItem(x) {
    if (!x || typeof x !== "object" || !KINDS[x.k]) return null;
    var t = +x.t; if (!isFinite(t) || t <= 0) return null; t = Math.round(t);
    var id = typeof x.id === "string" && /^[a-z0-9]{4,24}$/.test(x.id) ? x.id : "i" + t.toString(36);
    var o = { id: id, t: t, k: x.k };
    if (x.k === "pulse") {
      o.hr = int(x.hr, 25, 250); if (o.hr === null) return null;
      o.hrN = int(x.hrN, 0, 100000) || 0; o.rest = int(x.rest, 25, 250);
      var v = int(x.hrv, 1, 300); if (v !== null) o.hrv = v;   // 옛 기록에는 없다 — 없으면 칸을 만들지 않는다
      if (x.src === "band") o.src = "band";   // 블루투스 심박 센서로 잰 것 (옛 기록에는 없다)
    }
    if (x.k === "breath") {
      var b = +x.bac; if (!isFinite(b) || b < 0 || b > 0.5) return null;
      o.bac = Math.round(b * 1000) / 1000;
    }
    return o;
  }
  function sortTrim(items) {
    var seen = {}, out = [];
    items.forEach(function (x) { if (x && !seen[x.id]) { seen[x.id] = 1; out.push(x); } });
    out.sort(function (a, b) { return b.t - a.t; });   // 최신이 앞
    return out.slice(0, MAX);
  }
  function clean(o) {
    var items = o && Array.isArray(o.items) ? o.items.map(cleanItem).filter(Boolean) : [];
    return { v: 1, items: sortTrim(items) };
  }
  function newId(t, rnd) { return (Math.round(t).toString(36) + (rnd || Math.random()).toString(36).slice(2, 6)).slice(0, 24); }
  /* 하나 더하기. 같은 id 는 한 번만 */
  function add(s, item, rnd) {
    s = clean(s); var x = cleanItem(Object.assign({ id: newId(item && item.t || 0, rnd) }, item));
    if (!x) return { state: s, item: null };
    return { state: { v: 1, items: sortTrim([x].concat(s.items)) }, item: x };
  }
  function remove(s, id) { s = clean(s); return { v: 1, items: s.items.filter(function (x) { return x.id !== id; }) }; }
  /* 다른 탭·가져온 파일과 합치기 — id 가 같으면 하나로 */
  function merge(a, b) { return { v: 1, items: sortTrim(clean(a).items.concat(clean(b).items)) }; }
  /* from 이후 종류별 개수 (맥박은 읽은 횟수) */
  function counts(s, from) {
    var c = { soda: 0, sugar: 0, pulse: 0, breath: 0 };
    clean(s).items.forEach(function (x) { if (x.t >= from) c[x.k]++; });
    return c;
  }
  /* 셸의 헬스커넥트 요약(window.onNativeHealth 로 오는 값) → 맥박 기록 하나. 값이 없으면 null */
  function fromHealth(r, now) {
    if (!r || typeof r !== "object" || r.error) return null;
    var hr = int(r.hrAvg, 25, 250); if (hr === null) return null;
    var t = +r.at; if (!isFinite(t) || t <= 0) t = now;
    var o = { t: Math.round(t), k: "pulse", hr: hr, hrN: int(r.hrN, 0, 100000) || 0, rest: int(r.restHr, 25, 250) };
    var v = int(r.hrvAvg, 1, 300); if (v !== null) o.hrv = v;   // 시계가 심박 변이를 남겼을 때만
    return o;
  }
  /* 블루투스 심박 센서로 잰 bpm 묶음 → 맥박 기록 하나 (2개 미만이면 null) */
  function fromBand(xs, now) {
    var v = (xs || []).filter(function (x) { return typeof x === "number" && x >= 25 && x <= 250; });
    if (v.length < 2) return null;
    var s = 0; v.forEach(function (x) { s += x; });
    return { t: Math.round(now), k: "pulse", hr: Math.round(s / v.length), hrN: v.length, src: "band" };
  }
  function label(x) {
    if (x.k === "breath") return "음주 측정기 " + x.bac.toFixed(3) + "% (적은 숫자)";
    if (x.k !== "pulse") return KINDS[x.k];
    if (x.src === "band") return "맥박 " + x.hr + "회/분 (블루투스 센서로 1분 · " + x.hrN + "번 잼)";
    return "맥박 " + x.hr + "회/분" + (x.hrN ? " (최근 6시간 평균 · " + x.hrN + "번 잼)" : "") + (x.rest ? " · 안정 시 " + x.rest + "회/분" : "") + (x.hrv ? " · 심박 변이 " + x.hrv + "ms" : "");
  }
  return { KINDS: KINDS, MAX: MAX, clean: clean, add: add, remove: remove, merge: merge, counts: counts, fromHealth: fromHealth, fromBand: fromBand, label: label };
});
