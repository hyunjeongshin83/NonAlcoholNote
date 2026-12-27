import test from "node:test";
import fs from "node:fs"; import crypto from "node:crypto"; import assert from "node:assert/strict";
// 안내 화면(index.html)은 쪽 안 스크립트를 해시로만 허용합니다(web.dev Strict CSP). 스크립트를 고치면 CSP 의 sha256 도 같이 바꿔야 화면이 돕니다.
test("index.html: 쪽 안 스크립트마다 CSP script-src 에 맞는 sha256 해시가 있음", () => {
  const h = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const csp = (h.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/) || [])[1];
  assert.ok(csp, "CSP meta 가 있음");
  const scriptSrc = csp.split(";").map(s => s.trim()).find(s => s.startsWith("script-src"));
  const inl = [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.ok(inl.length >= 1);
  for (const s of inl) {
    const hash = "'sha256-" + crypto.createHash("sha256").update(s, "utf8").digest("base64") + "'";
    assert.ok(scriptSrc.includes(hash), "script-src 에 " + hash + " 가 있어야 함");
  }
});
