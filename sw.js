/* 금주노트 서비스워커 — 오프라인에서도 열리도록 캐시 */
const CACHE="nonalcohol-v37";   // v37: 웹 잠시 닫음 (closed.js · closed.html, 2027-01-02) · v36: 기록 지우기 되돌리기 · 꼭 고를 칸 안내 (UX 리서치 2026-12-30) · v35: dualwear.js (시계와 링을 함께 찰 때) · v34: visitreport.js (진료·약국 상담용 요약) · 링·밴드 공개 연구 세 줄 · v33: wearables.js (링·밴드 목록 · 블루투스 심박 센서로 맥박 1분 재기 · 안드로이드 앱) · v32: 통계에 맥박·심박 변이 그래프(hrline.js · 안드로이드 앱만) · v31: 쉬어 갈 곳 카드에 예약하는 법 · 길찾기(출발·도착) · v30: 도움 탭 「마신 뒤 쉬어 갈 곳 찾기」 지도 · 맥박 기록에 심박 변이 · 통계에 전날 술과 심박 변이 · v29: 헬스 커넥트 음주 칸에 남기기 (안드로이드 앱) · v28: intake.js (탄산음료·단 것·맥박 기록) · 기록 화면 카드 · v27: wristgesture.js 두 방향(시계를 찬 방향) · v26: wristgesture.js · watchsense.js (시계 물음) · v25: research.js 사진(labPhotos · 기본 꺼짐) · v24: 마신 날 기록 뒤 「힘들면 도움받기 보기」 단추 (NA-2) · 서울 25개 자치구 센터 전화 (NA-3) · 변화 이유 저울 카드 (NA-1) · v23: research.js 에 auto_record 칸 (코드북 2) · v22: research.js 가 IRB 번호 없이는 켜지지 않게 바뀜 (옛 사본이 오프라인에 남지 않게)
const ASSETS=["closed.html","closed.js","index.html","NonAlcohol_app.html","nadb.js","manifest.webmanifest","icon-192.png","icon-512.png","icon-512-maskable.png","apple-touch-icon.png","favicon-32.png","wristgesture.js","watchsense.js","intake.js","hrline.js","wearables.js","visitreport.js","dualwear.js"];
const own=(req)=>caches.open(CACHE).then(c=>c.match(req));   // 같은 주소의 다른 앱 캐시는 읽지 않는다
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS).then(()=>Promise.all(["vendor/sql-wasm.js","vendor/sql-wasm.wasm"].map(u=>c.add(u).catch(()=>{}))))).then(()=>self.skipWaiting()));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("nonalcohol-")&&x!==CACHE)  /* 같은 주소(github.io)의 다른 앱 캐시는 지우지 않는다 */.map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{
  const req=e.request; if(req.method!=="GET")return;
  const u=new URL(req.url);
  if(u.origin!==self.location.origin){ e.respondWith(fetch(req).catch(()=>own(req))); return; } // 글꼴 등 외부: 네트워크 우선
  if(req.mode==="navigate"){ // HTML: 네트워크 우선(항상 최신), 오프라인 시 캐시
    e.respondWith(fetch(req).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(req,c)).catch(()=>{});return r;}).catch(()=>own(req).then(h=>h||own("NonAlcohol_app.html"))));
    return;
  }
  // 연구 저장 코드(research.js): 네트워크 우선 + 매번 서버에 최신 여부 확인, 오프라인일 때만 캐시 (캐시 우선이면 옛 코드가 새 화면과 섞임).
  if(/\/(closed|research|wristgesture|watchsense|intake|wearables|visitreport|dualwear)\.js$/.test(u.pathname)){
    e.respondWith(fetch(req,{cache:"no-cache"}).then(r=>{ if(!r.ok) return own(req).then(h=>h||r); const c=r.clone();caches.open(CACHE).then(x=>x.put(req,c)).catch(()=>{});return r;}).catch(()=>own(req)));   // 오류 응답(404·500)은 캐시에 넣지 않고 좋은 사본을 쓴다
    return;
  }
  // 연구 설정(research-config.js)은 비상 차단 스위치(enabled:false)라 캐시를 절대 대신 쓰지 않는다 — 서버에서 못 받거나 오류 응답이면 꺼진 설정을 돌려줘 옛 enabled:true 로 업로드가 나가지 않게 한다.
  if(/\/research-config\.js$/.test(u.pathname)){
    const off=()=>new Response('window.NA_RESEARCH_CONFIG={enabled:false,clientId:"",consentVersion:"",consentText:"",irb:""};',{status:200,headers:{"Content-Type":"text/javascript; charset=utf-8","Cache-Control":"no-store"}});
    e.respondWith(fetch(req,{cache:"no-store"}).then(r=>r&&r.ok?r:off()).catch(off));
    return;
  }
  e.respondWith(own(req).then(h=>h||fetch(req).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(req,c)).catch(()=>{});return r;})));
});
