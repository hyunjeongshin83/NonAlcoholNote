/* 맥박·심박 변이 그래프 — 헬스 커넥트에서 읽은 값(안드로이드 앱만)에 내가 적은 술·탄산·단 것 시각을 같은 시간축에 겹쳐 그린다.
 * 숫자만 그린다. 좋다·나쁘다, 술 때문이라는 말을 하지 않는다 (판정 문구 없음).
 * 색만으로 가르지 않는다: 맥박은 동그라미와 실선, 심박 변이는 네모와 점선, 기록은 세로 점선과 글자(소·맥·탄·단 …).
 * 색은 앱에 이미 있는 토큰(--g6 · --d3 · --ink · --line)만 쓴다. 분홍 계열은 쓰지 않는다.
 * 흰 바탕 대비(WCAG 상대휘도): --g6 #0E6B48 6.53:1 · --d3 #5A716D 5.23:1 · --ink #122423 16.12:1 — 선·표시(3:1 이상)와 글자(4.5:1 이상) 모두 넘는다. --line 은 눈금·바닥선에만.
 * 자료는 이 기기 화면 안에서만 쓰고 저장하지 않는다 (헬스 커넥트에 이미 있으니 다시 읽으면 된다). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HrLine = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var H = 3600000, D = 24 * H;
  var MARK = { soda: "탄", sugar: "단" };

  function num(x) { x = +x; return isFinite(x) ? x : null; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* 보기: "day" 는 지난 24시간(5분 칸), "week" 는 지난 7일(1시간 칸) */
  function range(view, now) {
    var w = view === "week" ? 7 * D : D;
    return { from: now - w, to: now, bin: view === "week" ? H : 5 * 60000, view: view === "week" ? "week" : "day" };
  }

  /* [[t, v], …] 를 깨끗하게 — 범위 밖·숫자 아님·말이 안 되는 값은 버리고 시간순으로 */
  function clean(pts, from, to, lo, hi) {
    return (Array.isArray(pts) ? pts : []).map(function (p) { return Array.isArray(p) ? [num(p[0]), num(p[1])] : [null, null]; })
      .filter(function (p) { return p[0] !== null && p[1] !== null && p[0] >= from && p[0] <= to && p[1] >= lo && p[1] <= hi; })
      .sort(function (a, b) { return a[0] - b[0]; });
  }

  /* 기록 표시 — 술(nonalcohol.v1 의 마신 기록)은 술 종류 첫 글자, 탄산·단 것(intake)은 탄·단 */
  function markers(logs, intake, from, to) {
    var out = [];
    (Array.isArray(logs) ? logs : []).forEach(function (l) {
      if (!l || l.kind !== "drink") return; var t = num(l.t); if (t === null || t < from || t > to) return;
      var b = typeof l.bev === "string" && l.bev ? l.bev.charAt(0) : "술";
      out.push({ t: t, k: "drink", label: b, name: (l.bev || "술") });
    });
    (Array.isArray(intake) ? intake : []).forEach(function (x) {
      if (!x || !MARK[x.k]) return; var t = num(x.t); if (t === null || t < from || t > to) return;
      out.push({ t: t, k: x.k, label: MARK[x.k], name: x.k === "soda" ? "탄산음료" : "단 것" });
    });
    return out.sort(function (a, b) { return a.t - b.t; });
  }

  function two(n) { return (n < 10 ? "0" : "") + n; }
  function ticks(r) {
    var out = [], d = new Date(r.from);
    if (r.view === "week") {
      d.setHours(0, 0, 0, 0); var t = d.getTime() + D;
      for (; t < r.to; t += D) { var x = new Date(t); out.push({ t: t, s: (x.getMonth() + 1) + "/" + x.getDate() }); }
    } else {
      d.setMinutes(0, 0, 0); var u = d.getTime() + H;
      for (; u < r.to; u += H) { var y = new Date(u); if (y.getHours() % 6 === 0) out.push({ t: u, s: y.getHours() + "시" }); }
    }
    return out;
  }

  /* 그래프 하나 (SVG 글자). kind: "hr"(동그라미·실선) | "hrv"(네모·점선) */
  function chart(pts, r, marks, kind, h) {
    var W = 340, L = 34, R = 8, T = 22, B = 20, Hh = h || 140;
    var pw = W - L - R, ph = Hh - T - B;
    var vs = pts.map(function (p) { return p[1]; });
    var lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs);
    if (lo === hi) { lo -= 5; hi += 5; }
    var pad = (hi - lo) * 0.1; lo = Math.floor(lo - pad); hi = Math.ceil(hi + pad);
    function X(t) { return L + (t - r.from) / (r.to - r.from) * pw; }
    function Y(v) { return T + (1 - (v - lo) / (hi - lo)) * ph; }
    var s = '<svg viewBox="0 0 ' + W + ' ' + Hh + '" width="100%" role="img" aria-hidden="true" focusable="false" style="display:block;overflow:visible">';
    s += '<line x1="' + L + '" y1="' + (T + ph) + '" x2="' + (W - R) + '" y2="' + (T + ph) + '" stroke="var(--line)" stroke-width="1"/>';
    [lo, hi].forEach(function (v) { s += '<text x="' + (L - 4) + '" y="' + (Y(v) + 4) + '" text-anchor="end" font-size="11" fill="var(--d3)">' + v + '</text>'; });
    ticks(r).forEach(function (k) { var x = X(k.t).toFixed(1); s += '<line x1="' + x + '" y1="' + T + '" x2="' + x + '" y2="' + (T + ph) + '" stroke="var(--line)" stroke-width="1"/><text x="' + x + '" y="' + (Hh - 5) + '" text-anchor="middle" font-size="11" fill="var(--d3)">' + esc(k.s) + '</text>'; });
    marks.forEach(function (m) {
      var x = X(m.t).toFixed(1);
      s += '<line x1="' + x + '" y1="' + (T - 2) + '" x2="' + x + '" y2="' + (T + ph) + '" stroke="var(--d3)" stroke-width="1.5" stroke-dasharray="2 3"/>';
      s += '<rect x="' + (x - 8) + '" y="' + (T - 18) + '" width="16" height="16" rx="4" fill="#fff" stroke="var(--d3)" stroke-width="1"/>';
      s += '<text x="' + x + '" y="' + (T - 6) + '" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">' + esc(m.label) + '</text>';
    });
    // 칸이 비면 선을 끊는다 (없던 값을 이어 그리지 않게). 맥박은 세 칸, 심박 변이는 원래 드물게 재므로 하루 보기 6시간 · 일주일 보기 2일
    var gap = kind === "hrv" ? (r.view === "week" ? 2 * D : 6 * H) : r.bin * 3, d = "", prev = null;
    pts.forEach(function (p) { d += (prev && p[0] - prev[0] <= gap ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1); prev = p; });
    var col = kind === "hrv" ? "var(--d3)" : "var(--g6)";
    s += '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="2"' + (kind === "hrv" ? ' stroke-dasharray="5 3"' : '') + ' stroke-linejoin="round"/>';
    // 점은 40개쯤만 찍되, 선이 끊긴 앞뒤 점(혼자 있는 값 포함)은 언제나 찍는다 — 선이 없는 값이 사라지지 않게
    var every = Math.max(1, Math.ceil(pts.length / 40));
    pts.forEach(function (p, i) {
      var edge = i === 0 || i === pts.length - 1 || p[0] - pts[i - 1][0] > gap || pts[i + 1][0] - p[0] > gap;
      if (i % every && !edge) return; var x = X(p[0]).toFixed(1), y = Y(p[1]).toFixed(1);
      s += kind === "hrv" ? '<rect x="' + (x - 2.5) + '" y="' + (y - 2.5) + '" width="5" height="5" fill="#fff" stroke="' + col + '" stroke-width="1.5"/>'
                          : '<circle cx="' + x + '" cy="' + y + '" r="2.5" fill="#fff" stroke="' + col + '" stroke-width="1.5"/>';
    });
    return s + "</svg>";
  }

  function stat(pts) {
    if (!pts.length) return null;
    var vs = pts.map(function (p) { return p[1]; }), sum = vs.reduce(function (a, b) { return a + b; }, 0);
    return { n: vs.length, lo: Math.round(Math.min.apply(null, vs)), hi: Math.round(Math.max.apply(null, vs)), mean: Math.round(sum / vs.length) };
  }

  /* 화면에 넣을 것 — { hr:{svg, stat} | null, hrv:{svg, stat} | null, marks:[…], text:"읽어 주는 글" } */
  function build(series, logs, intake, view, now) {
    var r = range(view, now);
    var hr = clean(series && series.hr, r.from, r.to, 25, 250), hrv = clean(series && series.hrv, r.from, r.to, 1, 300);
    var mk = markers(logs, intake, r.from, r.to);
    var out = { range: r, marks: mk, hr: null, hrv: null };
    if (hr.length) out.hr = { svg: chart(hr, r, mk, "hr", 150), stat: stat(hr) };
    if (hrv.length) out.hrv = { svg: chart(hrv, r, mk, "hrv", 110), stat: stat(hrv) };
    var t = [];
    if (out.hr) t.push("맥박 " + out.hr.stat.n + "칸, 평균 " + out.hr.stat.mean + "회/분 (가장 낮음 " + out.hr.stat.lo + " · 가장 높음 " + out.hr.stat.hi + ")");
    if (out.hrv) t.push("심박 변이 " + out.hrv.stat.n + "번, 평균 " + out.hrv.stat.mean + "ms (" + out.hrv.stat.lo + "~" + out.hrv.stat.hi + ")");
    var by = {}; mk.forEach(function (m) { by[m.name] = (by[m.name] || 0) + 1; });
    var ms = Object.keys(by).map(function (k) { return k + " " + by[k] + "번"; });
    t.push(ms.length ? "같은 때 적은 기록: " + ms.join(", ") : "이 기간에 적은 술·탄산·단 것 기록은 없어요");
    out.text = t.join(". ") + ".";
    return out;
  }

  return { range: range, clean: clean, markers: markers, build: build };
});
