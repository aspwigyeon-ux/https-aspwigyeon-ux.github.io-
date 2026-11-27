/* ══════════════════════════════════════════════════════════
   피클 합동 비서실 · 설정 파일
   ──────────────────────────────────────────────────────────
   아무것도 넣지 않으면 "데모 모드"로 동작합니다.
   Firebase Realtime Database 값을 아래에 채워 넣으면,
   이 페이지에 접속한 모든 피클이 같은 사무실에서 실시간으로 만납니다.
   (페이지 우측 상단 ⚙️ DB 연결 버튼에서 넣어도 똑같이 동작합니다.)
   ══════════════════════════════════════════════════════════ */
window.PICKLE_OFFICE_CONFIG = {
  /* 기본 방 코드 — 주소에 ?room=XXXX 가 있으면 그 값이 우선합니다. */
  room: 'PICKLE-OFFICE',

  /* Firebase Realtime Database 설정. 비워두면 데모 모드. */
  firebase: {
    databaseURL: '',       // 예: 'https://my-pickle-office-default-rtdb.firebaseio.com'
    apiKey: '',            // 예: 'AIzaSy…'            (선택)
    authDomain: '',        // 예: 'my-pickle-office.firebaseapp.com' (선택)
    projectId: '',         // 예: 'my-pickle-office'  (선택)
    appId: ''              // 예: '1:1234567890:web:abcdef' (선택)
  }
};
