# 🥒 피클 합동 비서실 — 오피스 맵

자음 하나가 몸이 되고, 두 눈이 달린 피클 캐릭터들이 돌아다니는 **2D 인터랙티브 사무실**입니다.
정적 HTML/CSS/JS 한 벌로 동작하며, Firebase Realtime Database 값을 넣으면 같은 방 코드로 들어온
사람들의 피클과 **실시간으로** 같은 사무실에서 만납니다.

```
index.html    화면 구조 + 오피스 맵(SVG)
style.css     디자인 · 반응형
app.js        캐릭터 · 이동 · 채팅 · 메모 · 실시간 연동
config.js     방 코드 / Firebase 설정 (여기만 고치면 됩니다)
```

## 무엇을 할 수 있나요

- **오피스 맵** — 작업실 · 회의실 · 라운지 · 로비, 네 구역이 한눈에 보이는 탑다운 사무실.
- **내 피클** — 기본은 자음 `ㅁ` + 하늘색 **미미**. 이름 · 자음 몸체 · 색상을 바꿔 나만의 피클로.
- **걸어다니기** — 맵의 빈 곳을 누르면 그 자리로, 구역을 누르면 그 구역 자리로 걸어갑니다.
  가는 동안 살짝 흔들리며 걷고, 도착하면 상태 문구가 바뀝니다.
- **말풍선 · 채팅** — 채팅창에서 보내면 내 피클 머리 위에 말풍선이 뜹니다.
  데모 모드에서는 친구 피클이 상황에 맞게 대답하고, 가끔 먼저 말을 겁니다.
- **메모 보드** — 오늘의 안건·할 일을 추가 · 완료 · 삭제. 회의실 화이트보드 콘셉트.
- **피클 탭** — 지금 사무실에 있는 피클 목록, 부르기, 방 코드 · 초대 링크 복사.
- **반응형** — 데스크톱은 지도+패널 2단, 모바일은 지도 위·패널 아래로 쌓여 앱처럼 조작됩니다.
- **확대 모드** — 🔍 버튼을 누르면 내 피클을 따라가는 줌인 화면으로 전환됩니다.

## Firebase Realtime Database 연결하기

기본 상태는 **데모 모드**입니다. 친구 피클들은 시뮬레이션이라 혼자서도 모든 기능을 볼 수 있어요.
실제로 여러 사람이 같은 사무실에 모이게 하려면:

1. [Firebase 콘솔](https://console.firebase.google.com)에서 프로젝트를 만들고
   **Realtime Database**를 생성합니다.
2. Realtime Database 규칙에서 읽기/쓰기를 허용합니다(테스트용 예시).

   ```json
   {
     "rules": {
       "rooms": {
         "$room": { ".read": true, ".write": true }
       }
     }
   }
   ```

3. 페이지 우측 상단 **⚙️ DB 연결** 버튼을 누르고 `Database URL`(과 선택 항목)을 넣습니다.
   값은 그 브라우저에만 저장되고, 넣는 즉시 실시간 모드로 전환됩니다.
4. 방문자 모두가 같은 방으로 들어오게 하려면 `config.js`를 고쳐 커밋하세요.

   ```js
   window.PICKLE_OFFICE_CONFIG = {
     room: 'PICKLE-OFFICE',
     firebase: {
       databaseURL: 'https://내-프로젝트-default-rtdb.firebaseio.com',
       projectId: '내-프로젝트'
     }
   };
   ```

   `?room=XXXX` 로 접속하면 그 방 코드가 우선 적용됩니다.

**데이터 구조**

```
rooms/{방코드}
  ├─ presence/{clientId}   { name, shape, color, x, y, zone, ts }   (접속 중일 때만)
  ├─ messages/{pushId}     { uid, name, shape, color, text, ts }
  └─ memos/{memoId}        { text, done }
```

> ⚠️ 규칙을 `true`로 열어둔 공개 데이터베이스에는 **민감한 정보를 넣지 마세요.**
> 이 저장소는 공개 페이지이므로, 코드·설정에 개인정보를 남기지 않는 것이 좋습니다.

## 꾸미기

- **구역 추가** — `app.js`의 `ZONES`에 좌표(`rect`)와 자리(`spot`)를 추가하고 `index.html`에
  같은 이름의 `.zone` 그룹을 넣으면 됩니다.
- **자음 캐릭터 추가** — `app.js`의 `SHAPES`에 `d`(경로)와 `eyes`(눈 좌표)를 넣으면
  꾸미기 화면과 캐릭터에 자동으로 나타납니다.
- **기본 친구들** — `FRIENDS` 배열에서 이름 · 자음 · 색 · 주로 있는 구역을 바꿀 수 있습니다.

## GitHub Pages로 열기

저장소 → **Settings** → 왼쪽 **Pages** → *Build and deployment* 에서
**Source: Deploy from a branch**, **Branch: `main` / `(root)`** 를 고르고 **Save**.
1~2분 뒤 아래 주소에서 열립니다.

```
https://aspwigyeon-ux.github.io/https-aspwigyeon-ux.github.io-/
```

## 참고

- 외부 라이브러리 없이 순수 HTML · CSS · JavaScript(ES6)로만 만들었습니다.
- Firebase SDK는 **DB 연결을 누른 순간에만** 불러옵니다(데모 모드는 완전 오프라인 동작).
- 아이폰 Safari · 안드로이드 Chrome · 데스크톱 브라우저에서 동작을 확인했습니다.
