/* ══════════════════════════════════════════════════════════════
   피클 합동 비서실 · 오피스 맵
   ──────────────────────────────────────────────────────────────
   · 자음 몸체 + 두 눈을 가진 피클 캐릭터가 2D 사무실을 걸어다닙니다.
   · 기본은 데모 모드(친구 피클은 시뮬레이션)이고,
     config.js 또는 ⚙️ DB 연결에 Firebase Realtime Database 값을 넣으면
     같은 방 코드로 들어온 피클들과 실시간으로 만납니다.
   ══════════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const timeStr = ts => new Date(ts).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });

  /* ─────────────────────────────────────────────
     1. 지도 정의
     ───────────────────────────────────────────── */
  const VIEW = { x: 0, y: 0, w: 1000, h: 860 };

  const ZONES = {
    desk:    { name: '작업실', color: '#4FB9E8', status: '집중 작업 중',  rect: [54, 54, 426, 358],  spot: { x: 267, y: 340 }, spots: [[180, 300], [267, 340], [360, 300], [230, 380]] },
    meeting: { name: '회의실', color: '#A98CF2', status: '회의 중',       rect: [520, 54, 426, 358], spot: { x: 733, y: 388 }, spots: [[640, 388], [733, 388], [826, 388], [600, 300]] },
    lounge:  { name: '라운지', color: '#4FC194', status: '커피 타임',     rect: [54, 448, 426, 358], spot: { x: 267, y: 706 }, spots: [[200, 706], [300, 700], [380, 660], [150, 620]] },
    lobby:   { name: '로비',   color: '#F0A94C', status: '로비에서 대기 중', rect: [520, 448, 426, 358], spot: { x: 733, y: 686 }, spots: [[640, 690], [733, 686], [830, 686], [880, 560]] }
  };
  const ZONE_KEYS = Object.keys(ZONES);

  // 걷는 범위(바닥 안쪽)
  const WALK = { x1: 88, x2: 912, y1: 128, y2: 792 };

  /* ─────────────────────────────────────────────
     2. 자음 몸체 라이브러리 (100×100 좌표계)
     ───────────────────────────────────────────── */
  const SHAPES = {
    'ㅁ': { d: ['M22 24 H78 V76 H22 Z'], eyes: [[41.5, 50], [58.5, 50]] },
    'ㅂ': { d: ['M28 20 V80', 'M72 20 V80', 'M28 50 H72', 'M28 80 H72'], eyes: [[43, 36], [57, 36]] },
    'ㅅ': { d: ['M50 20 L16 80', 'M50 20 L84 80'], eyes: [[41, 56], [59, 56]] },
    'ㅇ': { d: ['M50 50 m-30 0 a30 30 0 1 0 60 0 a30 30 0 1 0 -60 0'], eyes: [[41.5, 52], [58.5, 52]] },
    'ㄴ': { d: ['M30 22 V78 H78'], eyes: [[52, 52], [66, 52]] },
    'ㄷ': { d: ['M78 22 H30 V78 H78'], eyes: [[50, 50], [64, 50]] },
    'ㄱ': { d: ['M30 22 H78 V80'], eyes: [[50, 52], [64, 52]] },
    'ㅋ': { d: ['M30 18 H74 V82', 'M30 50 H74'], eyes: [[46, 34], [58, 34]] },
    'ㅎ': { d: ['M34 14 H66', 'M50 22 V30', 'M50 60 m-20 0 a20 20 0 1 0 40 0 a20 20 0 1 0 -40 0'], eyes: [[45, 60], [55, 60]] }
  };
  const SHAPE_KEYS = Object.keys(SHAPES);

  const COLORS = ['#5AC2EE', '#B9A6F5', '#8FD9B6', '#FFB59E', '#FFD37A', '#F7A8C4', '#9EC5F5', '#C7B6A0'];

  const CRITTER_SCALE = 0.7;

  function shapeMarkup(shape, color) {
    const s = SHAPES[shape] || SHAPES['ㅁ'];
    const d = s.d.join(' ');
    const eyes = s.eyes.map(([x, y]) => `
      <ellipse cx="${x}" cy="${y}" rx="6.2" ry="7.2" fill="#fff" stroke="#2A2839" stroke-width="2.4"/>
      <circle cx="${x + 1.6}" cy="${y + 1.2}" r="2.5" fill="#2A2839"/>
      <circle cx="${x + 2.9}" cy="${y - 2.4}" r="1.05" fill="#fff"/>`).join('');
    return `<g transform="translate(-50,-50)">
      <path d="${d}" fill="none" stroke="#2A2839" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${d}" fill="none" stroke="${color}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
      <g class="c-eyes">${eyes}</g>
    </g>`;
  }

  function avatarSVG(m, size = 30) {
    return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">${shapeMarkup(m.shape, m.color)}</svg>`;
  }

  /* ─────────────────────────────────────────────
     3. 상태
     ───────────────────────────────────────────── */
  const CFG = (window.PICKLE_OFFICE_CONFIG = Object.assign({ room: 'PICKLE-OFFICE', firebase: {} }, window.PICKLE_OFFICE_CONFIG || {}));

  const store = {
    get(k, d) { try { const v = localStorage.getItem('pickle-office:' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('pickle-office:' + k, JSON.stringify(v)); } catch { /* private mode */ } },
    del(k) { try { localStorage.removeItem('pickle-office:' + k); } catch { /* noop */ } }
  };

  const urlRoom = new URLSearchParams(location.search).get('room');

  const state = {
    mode: 'demo',                   // 'demo' | 'live'
    room: (urlRoom || CFG.room || 'PICKLE-OFFICE').toUpperCase(),
    uid: store.get('uid', null) || ('u' + Math.random().toString(36).slice(2, 9)),
    memos: store.get('memos', null),
    messages: [],
    hintDone: false
  };
  store.set('uid', state.uid);

  const me = {
    id: state.uid,
    isMe: true,
    name: '미미',
    shape: 'ㅁ',
    color: '#5AC2EE',
    x: 267, y: 340, target: null,
    zone: 'desk',
    bubble: null,
    dir: 1,
    moving: false
  };
  Object.assign(me, store.get('me', {}));

  const sims = [];
  const remote = new Map();
  const all = () => [me, ...(state.mode === 'live' ? [...remote.values()] : sims)];

  /* ─────────────────────────────────────────────
     4. SVG 그리기 도우미
     ───────────────────────────────────────────── */
  const svgEl = () => $('#office');
  function add(parent, tag, attrs = {}) {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) el.setAttribute(k, attrs[k]);
    parent.appendChild(el);
    return el;
  }
  function addText(parent, text, attrs = {}) {
    const el = add(parent, 'text', attrs);
    el.textContent = text;
    return el;
  }

  /* ─────────────────────────────────────────────
     5. 가구 · 소품
     ───────────────────────────────────────────── */
  function plant(g, x, y, s = 1) {
    add(g, 'ellipse', { cx: x, cy: y + 3, rx: 24 * s, ry: 8 * s, fill: '#2A2839', opacity: '.07' });
    add(g, 'path', { d: `M${x - 15 * s} ${y - 6 * s} L${x + 15 * s} ${y - 6 * s} L${x + 11 * s} ${y + 16 * s} L${x - 11 * s} ${y + 16 * s} Z`, fill: '#E9A97F' });
    add(g, 'ellipse', { cx: x, cy: y - 6 * s, rx: 15 * s, ry: 5 * s, fill: '#F3C4A4' });
    [[-1, -20, -34], [1, -22, -30], [-16, -26, -6], [16, -26, -2], [0, -30, 0]].forEach(([dx, dy, rot]) => {
      add(g, 'ellipse', {
        cx: x + dx * s, cy: y + (dy + 6) * s, rx: 11 * s, ry: 19 * s,
        fill: dy < -28 ? '#7FCFA6' : '#95D9B6',
        transform: `rotate(${rot} ${x + dx * s} ${y + (dy + 6) * s})`
      });
    });
  }

  function desk(g, x, y) {
    add(g, 'rect', { x, y: y + 10, width: 116, height: 70, rx: 15, fill: '#DCC9B1' });
    add(g, 'rect', { x, y, width: 116, height: 70, rx: 15, fill: '#FFFCF6', stroke: '#E7D9C6', 'stroke-width': 2 });
    add(g, 'rect', { x: x + 36, y: y + 14, width: 44, height: 30, rx: 5, fill: '#3C3A52' });
    add(g, 'rect', { x: x + 39, y: y + 17, width: 38, height: 24, rx: 3, fill: '#BFE9FB' });
    add(g, 'path', { d: `M${x + 58} ${y + 44} v7`, stroke: '#3C3A52', 'stroke-width': 4, 'stroke-linecap': 'round' });
    add(g, 'rect', { x: x + 34, y: y + 50, width: 48, height: 9, rx: 3, fill: '#EFE5D5' });
    add(g, 'circle', { cx: x + 99, cy: y + 24, r: 6.5, fill: '#FFB59E' });
    add(g, 'path', { d: `M${x + 105} ${y + 21} q5.5 3 0 6`, stroke: '#FFB59E', 'stroke-width': 2.4, fill: 'none' });
    // 의자
    add(g, 'rect', { x: x + 36, y: y + 84, width: 44, height: 40, rx: 14, fill: '#CFE8F8' });
    add(g, 'rect', { x: x + 44, y: y + 90, width: 28, height: 5, rx: 2.5, fill: '#B7DDF3' });
  }

  function buildFurniture() {
    const g = $('#furniture');

    /* ── 작업실 ── */
    [88, 216, 344].forEach(x => desk(g, x, 150));
    // 서랍장 + 화분
    add(g, 'rect', { x: 60, y: 292, width: 40, height: 92, rx: 10, fill: '#E6D6C1' });
    [0, 1, 2].forEach(i => add(g, 'rect', { x: 68, y: 302 + i * 28, width: 24, height: 18, rx: 5, fill: '#FBF2E5' }));
    plant(g, 440, 352, 0.82);
    // 벽 액자
    add(g, 'rect', { x: 356, y: 66, width: 88, height: 56, rx: 8, fill: '#FFFDF7', stroke: '#DFCFB8', 'stroke-width': 3 });
    add(g, 'path', { d: 'M362 108 q22 -26 40 -6 q14 14 36 -10 v26 h-76 z', fill: '#BFE9FB' });
    add(g, 'circle', { cx: 424, cy: 82, r: 6, fill: '#FFD37A' });

    /* ── 회의실 ── */
    // 화이트보드
    add(g, 'rect', { x: 648, y: 84, width: 224, height: 70, rx: 8, fill: '#FFFDF7', stroke: '#D9CBB6', 'stroke-width': 3 });
    add(g, 'path', { d: 'M666 108 h44 M666 122 h68', stroke: '#9FD3E8', 'stroke-width': 4, 'stroke-linecap': 'round' });
    [[724, 104, '#FFD37A'], [774, 100, '#FFB59E'], [812, 112, '#B9A6F5']].forEach(([x, y, c]) => {
      add(g, 'rect', { x, y, width: 22, height: 22, rx: 3, fill: c, opacity: '.85', transform: `rotate(-4 ${x + 11} ${y + 11})` });
    });
    add(g, 'rect', { x: 700, y: 154, width: 60, height: 6, rx: 3, fill: '#D9CBB6' });
    // 테이블
    add(g, 'rect', { x: 640, y: 230, width: 190, height: 100, rx: 44, fill: '#D8C7AF' });
    add(g, 'rect', { x: 636, y: 220, width: 194, height: 100, rx: 44, fill: '#FFFCF6', stroke: '#E7D9C6', 'stroke-width': 2 });
    add(g, 'rect', { x: 664, y: 246, width: 58, height: 36, rx: 6, fill: '#3C3A52' });
    add(g, 'rect', { x: 668, y: 250, width: 50, height: 28, rx: 3, fill: '#BFE9FB' });
    add(g, 'rect', { x: 736, y: 250, width: 34, height: 24, rx: 4, fill: '#fff', stroke: '#E8DCCB', 'stroke-width': 2, transform: 'rotate(-7 753 262)' });
    add(g, 'circle', { cx: 700, cy: 300, r: 6, fill: '#8FD9B6' });
    add(g, 'circle', { cx: 762, cy: 298, r: 6, fill: '#F7A8C4' });
    // 의자 6개
    [[654, 182], [718, 182], [782, 182], [654, 324], [718, 324], [782, 324]].forEach(([x, y]) => {
      add(g, 'rect', { x, y, width: 46, height: 34, rx: 13, fill: '#E6DFFB' });
    });
    // 벽시계
    add(g, 'circle', { cx: 906, cy: 108, r: 18, fill: '#FFFDF7', stroke: '#D9CBB6', 'stroke-width': 3 });
    add(g, 'path', { d: 'M906 108 v-10 M906 108 l7 5', stroke: '#8C86A2', 'stroke-width': 2.6, 'stroke-linecap': 'round' });

    /* ── 라운지 ── */
    add(g, 'rect', { x: 80, y: 500, width: 376, height: 290, rx: 26, fill: '#DCF1E7', opacity: '.75' });
    add(g, 'rect', { x: 80, y: 500, width: 376, height: 290, rx: 26, fill: 'none', stroke: '#B7E4D2', 'stroke-width': 2, 'stroke-dasharray': '9 10' });
    // 소파
    add(g, 'rect', { x: 96, y: 548, width: 190, height: 78, rx: 20, fill: '#B4E3CA', stroke: '#96D2B4', 'stroke-width': 2 });
    add(g, 'rect', { x: 106, y: 578, width: 170, height: 42, rx: 15, fill: '#DDF5EA', stroke: '#B7E4D2', 'stroke-width': 2 });
    add(g, 'rect', { x: 96, y: 548, width: 20, height: 78, rx: 10, fill: '#9FD9BC' });
    add(g, 'rect', { x: 266, y: 548, width: 20, height: 78, rx: 10, fill: '#9FD9BC' });
    add(g, 'rect', { x: 126, y: 554, width: 34, height: 24, rx: 9, fill: '#FFD37A', stroke: '#E9C167', 'stroke-width': 2 });
    add(g, 'rect', { x: 218, y: 554, width: 34, height: 24, rx: 9, fill: '#FFB59E', stroke: '#EBA089', 'stroke-width': 2 });
    // 커피 테이블
    add(g, 'rect', { x: 318, y: 566, width: 98, height: 72, rx: 18, fill: '#DCC9B1' });
    add(g, 'rect', { x: 316, y: 556, width: 98, height: 72, rx: 18, fill: '#FFFCF6', stroke: '#E7D9C6', 'stroke-width': 2 });
    add(g, 'circle', { cx: 344, cy: 582, r: 8, fill: '#FFB59E' });
    add(g, 'circle', { cx: 366, cy: 594, r: 8, fill: '#8FD9B6' });
    add(g, 'rect', { x: 340, y: 604, width: 44, height: 12, rx: 3, fill: '#EDE3D6', transform: 'rotate(-5 362 610)' });
    // 암체어
    add(g, 'rect', { x: 96, y: 676, width: 96, height: 84, rx: 20, fill: '#B4E3CA', stroke: '#96D2B4', 'stroke-width': 2 });
    add(g, 'rect', { x: 106, y: 694, width: 76, height: 44, rx: 14, fill: '#DDF5EA', stroke: '#B7E4D2', 'stroke-width': 2 });
    // 화분 2개
    plant(g, 424, 512, 0.95);
    plant(g, 132, 512, 0.7);

    /* ── 로비 ── */
    add(g, 'rect', { x: 700, y: 470, width: 200, height: 34, rx: 10, fill: '#2A2839' });
    addText(g, 'PICKLE OFFICE', { x: 800, y: 493, 'text-anchor': 'middle', fill: '#FFE9B8', 'font-size': 15, 'letter-spacing': 2.2, 'font-family': 'Jua, sans-serif' });
    // 안내 데스크
    add(g, 'rect', { x: 600, y: 530, width: 200, height: 76, rx: 18, fill: '#DCC9B1' });
    add(g, 'rect', { x: 596, y: 520, width: 200, height: 76, rx: 18, fill: '#FFFCF6', stroke: '#E7D9C6', 'stroke-width': 2 });
    add(g, 'rect', { x: 620, y: 536, width: 52, height: 34, rx: 5, fill: '#3C3A52' });
    add(g, 'rect', { x: 623, y: 539, width: 46, height: 28, rx: 3, fill: '#CFEAFB' });
    add(g, 'circle', { cx: 728, cy: 556, r: 9, fill: '#FFD37A', stroke: '#E6B95E', 'stroke-width': 2 });
    add(g, 'rect', { x: 744, y: 546, width: 34, height: 22, rx: 4, fill: '#fff', stroke: '#E8DCCB', 'stroke-width': 2, transform: 'rotate(6 761 557)' });
    // 안내 의자
    // 도어 매트
    add(g, 'rect', { x: 690, y: 726, width: 150, height: 62, rx: 12, fill: '#F8E6CE', stroke: '#E3C9A4', 'stroke-width': 2, 'stroke-dasharray': '8 7' });
    addText(g, 'WELCOME', { x: 765, y: 764, 'text-anchor': 'middle', fill: '#CFA87C', 'font-size': 14, 'letter-spacing': 3, 'font-family': 'Jua, sans-serif' });
    plant(g, 900, 706, 0.9);
    plant(g, 556, 782, 0.62);

    /* ── 문 (아래 벽) ── */
    add(g, 'rect', { x: 700, y: 798, width: 120, height: 30, rx: 4, fill: '#F3C39D', stroke: '#D79E76', 'stroke-width': 2 });
    add(g, 'circle', { cx: 806, cy: 814, r: 3.4, fill: '#7A5A36' });
    add(g, 'path', { d: 'M700 828 a120 120 0 0 1 120 0', fill: 'none', stroke: '#E7D9C6', 'stroke-width': 2, 'stroke-dasharray': '6 6' });
  }

  function buildZoneLabels() {
    const g = $('#zoneLabels');
    ZONE_KEYS.forEach(k => {
      const z = ZONES[k];
      const [x, y] = z.rect;
      const w = 26 + 21 * z.name.length;
      add(g, 'rect', { x: x + 16, y: y + 12, width: w, height: 30, rx: 15, fill: z.color });
      addText(g, z.name, { x: x + 16 + w / 2, y: y + 33, 'text-anchor': 'middle' });
    });
  }

  function buildZoneChips() {
    const wrap = $('#zoneChips');
    wrap.innerHTML = ZONE_KEYS.map(k => {
      const z = ZONES[k];
      return `<button class="zchip" type="button" data-zone="${k}"><i style="background:${z.color}"></i>${z.name}</button>`;
    }).join('');
    wrap.addEventListener('click', e => {
      const btn = e.target.closest('.zchip');
      if (!btn) return;
      goToZone(btn.dataset.zone);
    });
  }

  /* ─────────────────────────────────────────────
     6. 캐릭터
     ───────────────────────────────────────────── */
  function createCritter(m) {
    const g = add($('#critters'), 'g', { class: 'critter' + (m.isMe ? ' is-me' : '') });
    g.dataset.cid = m.id;
    g.style.setProperty('--d', (Math.random() * 3).toFixed(2));

    add(g, 'ellipse', { class: 'c-shadow', cx: 0, cy: -2, rx: 25, ry: 7.5, fill: '#2A2839', opacity: '.15' });

    const body = add(g, 'g', { class: 'c-body' });
    add(body, 'ellipse', { class: 'c-ring', cx: 0, cy: 0, rx: 52, ry: 56 });
    const shape = add(body, 'g', { class: 'c-shape' });
    shape.innerHTML = shapeMarkup(m.shape, m.color);

    const name = addText(g, m.name, { class: 'c-name', x: 0, y: 20, 'text-anchor': 'middle' });

    g.addEventListener('click', ev => {
      ev.stopPropagation();
      onCritterClick(m);
    });

    m.el = g; m.body = body; m.shapeEl = shape; m.nameEl = name;
  }

  function syncCritters() {
    const list = all();
    const ids = new Set(list.map(m => m.id));
    $$('.critter').forEach(el => { if (!ids.has(el.dataset.cid)) el.remove(); });
    list.forEach(m => { if (!m.el || !m.el.isConnected) createCritter(m); else m.nameEl.textContent = m.name; });
  }

  function zoneAt(x, y) {
    for (const k of ZONE_KEYS) {
      const [zx, zy, zw, zh] = ZONES[k].rect;
      if (x >= zx && x <= zx + zw && y >= zy && y <= zy + zh) return k;
    }
    return null;
  }

  function zoneName(k) { return k ? ZONES[k].name : '복도'; }

  function moveTo(m, x, y, opts = {}) {
    m.target = { x: clamp(x, WALK.x1, WALK.x2), y: clamp(y, WALK.y1, WALK.y2) };
    m.moving = true;
    if (opts.silent !== true && m.isMe) updateStatus();
  }

  // 다른 피클과 너무 가깝지 않은 자리를 고릅니다.
  function freeSpot(cx, cy, spread = 50, exclude = null, minDist = 82) {
    let best = { x: cx, y: cy }, bestScore = -1;
    for (let i = 0; i < 16; i++) {
      const p = {
        x: clamp(cx + rand(-spread, spread), WALK.x1, WALK.x2),
        y: clamp(cy + rand(-spread, spread), WALK.y1, WALK.y2)
      };
      let near = Infinity;
      all().forEach(o => {
        if (o === exclude) return;
        near = Math.min(near, Math.hypot(o.x - p.x, o.y - p.y));
      });
      if (near > bestScore) { bestScore = near; best = p; }
      if (near > minDist) return p;
    }
    return best;
  }

  function goToZone(key, member = me) {
    const z = ZONES[key];
    if (!z) return;
    if (member.isMe) {
      moveTo(member, z.spot.x, z.spot.y);
    } else {
      const [sx, sy] = pick(z.spots || [[z.spot.x, z.spot.y]]);
      const p = freeSpot(sx, sy, 26, member);
      moveTo(member, p.x, p.y);
    }
    ripple(z.spot.x, z.spot.y);
  }

  function onCritterClick(m) {
    if (m.isMe) {
      say(m, pick(['여기 있어요!', '부르셨어요? 😊', '무엇을 도와드릴까요?']), 3200);
    } else {
      say(m, pick(['안녕하세요!', '반가워요 🥒', '같이 일해요!']), 2600);
      flashZone(m.zone);
    }
    hideHint();
  }

  /* ─────────────────────────────────────────────
     7. 말풍선
     ───────────────────────────────────────────── */
  const bubbleEls = new Map();

  function say(m, text, ms = 4200) {
    if (!text) return;
    m.bubble = { text, until: performance.now() + ms };
    let el = bubbleEls.get(m.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'bubble' + (m.isMe ? ' me' : '');
      $('#bubbles').appendChild(el);
      bubbleEls.set(m.id, el);
    }
    el.textContent = text;
    el.style.display = '';
    el.classList.remove('is-out');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }

  function updateBubbles() {
    const svg = svgEl();
    const box = $('#mapViewport').getBoundingClientRect();
    const mtx = svg.getScreenCTM();
    for (const m of all()) {
      const el = bubbleEls.get(m.id);
      if (!el) continue;
      const alive = m.bubble && m.bubble.until > performance.now();
      if (!alive) {
        if (el.style.display !== 'none') {
          el.classList.add('is-out');
          el.style.display = 'none';
        }
        continue;
      }
      if (el.style.display === 'none') { el.style.display = ''; el.classList.remove('is-out'); }
      el.textContent = m.bubble.text;
      if (mtx) {
        const p = svg.createSVGPoint();
        p.x = m.x; p.y = m.y - 84;
        const s = p.matrixTransform(mtx);
        el.style.left = (s.x - box.left) + 'px';
        el.style.top = (s.y - box.top) + 'px';
      }
    }
  }

  /* ─────────────────────────────────────────────
     8. 카메라(확대 · 따라가기)
     ───────────────────────────────────────────── */
  const cam = {
    x: VIEW.x, y: VIEW.y, w: VIEW.w, h: VIEW.h,
    tx: VIEW.x, ty: VIEW.y, tw: VIEW.w, th: VIEW.h,
    follow: false
  };

  function setTargetView(x, y, w, h) {
    cam.tx = clamp(x, 0, VIEW.w - w);
    cam.ty = clamp(y, 0, VIEW.h - h);
    cam.tw = w; cam.th = h;
  }

  function focusFull() {
    cam.follow = false;
    setTargetView(0, 0, VIEW.w, VIEW.h);
    const btn = $('#btnZoom');
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = '<span aria-hidden="true">🔍</span> 확대';
  }

  function focusFollow() {
    cam.follow = true;
    const w = 640, h = w * (VIEW.h / VIEW.w);
    setTargetView(me.x - w / 2, me.y - h / 2, w, h);
    const btn = $('#btnZoom');
    btn.setAttribute('aria-pressed', 'true');
    btn.innerHTML = '<span aria-hidden="true">🗺️</span> 전체 보기';
  }

  function updateCamera(dt) {
    if (cam.follow) {
      const w = cam.tw, h = cam.th;
      setTargetView(me.x - w / 2, me.y - h / 2 - 20, w, h);
    }
    const k = 1 - Math.pow(0.0008, dt);
    cam.x += (cam.tx - cam.x) * k;
    cam.y += (cam.ty - cam.y) * k;
    cam.w += (cam.tw - cam.w) * k;
    cam.h += (cam.th - cam.h) * k;
    const svg = svgEl();
    const v = `${cam.x.toFixed(1)} ${cam.y.toFixed(1)} ${cam.w.toFixed(1)} ${cam.h.toFixed(1)}`;
    if (svg.getAttribute('viewBox') !== v) svg.setAttribute('viewBox', v);
  }

  /* ─────────────────────────────────────────────
     9. 프레임 루프
     ───────────────────────────────────────────── */
  const SPEED = 118; // 초당 이동 거리(SVG 단위)

  function stepMember(m, dt, now) {
    let moved = false;
    if (m.target) {
      const dx = m.target.x - m.x, dy = m.target.y - m.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 2.5) {
        m.x = m.target.x; m.y = m.target.y; m.target = null;
        onArrive(m);
      } else {
        const step = Math.min(dist, SPEED * dt);
        const nx = m.x + (dx / dist) * step;
        const ny = m.y + (dy / dist) * step;
        if (Math.abs(dx) > 1) m.dir = dx > 0 ? 1 : -1;
        m.x = nx; m.y = ny;
        moved = true;
        m.moving = true;
      }
    }
    m.walkPhase = (m.walkPhase || 0) + (moved ? dt * 11 : 0);

    const bob = moved ? Math.abs(Math.sin(m.walkPhase)) * 3.4 : Math.sin(now / 620 + (m.phase || 0)) * 1.1;
    const tilt = moved ? Math.sin(m.walkPhase) * 2.6 : 0;

    if (m.el) {
      m.el.setAttribute('transform', `translate(${m.x.toFixed(2)},${m.y.toFixed(2)})`);
      m.body.setAttribute('transform', `translate(0,${(-39 - bob).toFixed(2)}) rotate(${tilt.toFixed(2)}) scale(${CRITTER_SCALE},${CRITTER_SCALE})`);
    }
  }

  function onArrive(m) {
    m.moving = false;
    const z = zoneAt(m.x, m.y);
    const changed = z !== m.zone;
    m.zone = z;
    if (m.isMe) {
      updateStatus();
      flashZone(z);
      if (changed && z) {
        const zz = ZONES[z];
        // 가끔 친구가 따라옵니다
        if (state.mode === 'demo' && sims.length && Math.random() < 0.34) {
          const f = pick(sims);
          setTimeout(() => {
            if (f.target) return;
            const p = freeSpot(zz.spot.x, zz.spot.y, 70, f);
            moveTo(f, p.x, p.y);
            setTimeout(() => say(f, pick([`${zz.name}에 저도 갈게요!`, `${zz.name} 같이 가요~`, `저도 ${zz.name}에서 도울게요!`]), 3400), 2400);
          }, rand(700, 1600));
        }
      }
    }
  }

  let last = performance.now();
  let rafId = 0;
  let sortTick = 0;

  function sortCritters() {
    const list = all().slice().sort((a, b) => a.y - b.y);
    const parent = $('#critters');
    let changed = false;
    list.forEach((m, i) => { if (parent.children[i] !== m.el) changed = true; });
    if (changed) list.forEach(m => parent.appendChild(m.el));
  }

  // 서 있는 피클끼리 겹치지 않게 살살 밀어냅니다.
  function separate() {
    const list = all();
    const MIN = 64;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (a.target || b.target) continue;
        let dx = b.x - a.x, dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= MIN) continue;
        if (d < 0.8) { dx = rand(-1, 1) || 0.5; dy = 0.5; d = Math.hypot(dx, dy); }
        const push = Math.min((MIN - d) * 0.05, 0.8);
        dx /= d; dy /= d;
        a.x = clamp(a.x - dx * push, WALK.x1, WALK.x2);
        a.y = clamp(a.y - dy * push, WALK.y1, WALK.y2);
        b.x = clamp(b.x + dx * push, WALK.x1, WALK.x2);
        b.y = clamp(b.y + dy * push, WALK.y1, WALK.y2);
      }
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    all().forEach(m => stepMember(m, dt, now));
    separate();
    if (Live.on) Live.publish();
    if (++sortTick % 10 === 0) sortCritters();
    updateBubbles();
    updateCamera(dt);
    rafId = requestAnimationFrame(frame);
  }

  /* ─────────────────────────────────────────────
     10. 화면 밖 UI 갱신
     ───────────────────────────────────────────── */
  function updateStatus() {
    const z = zoneAt(me.x, me.y);
    me.zone = z;
    $('#statusAvatar').innerHTML = avatarSVG(me, 22);
    $('#statusName').textContent = me.name;
    $('#statusZone').textContent = zoneName(z);
    $('#statusText').textContent = me.target ? '이동 중…' : (z ? ZONES[z].status : '쉬는 중');
    $$('.zchip').forEach(c => c.classList.toggle('is-here', c.dataset.zone === z));
  }

  function flashZone(key) {
    $$('#zones .zone').forEach(g => g.classList.toggle('is-here', g.dataset.zone === key));
  }

  function ripple(x, y) {
    const g = $('#fx');
    const c = add(g, 'circle', { class: 'fx-ring', cx: x, cy: y, r: 7 });
    setTimeout(() => c.remove(), 700);
  }

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-on'), 2400);
  }

  function hideHint() {
    if (state.hintDone) return;
    state.hintDone = true;
    $('#mapHint').classList.add('is-gone');
  }

  /* ─────────────────────────────────────────────
     11. 채팅
     ───────────────────────────────────────────── */
  const chatLog = $('#chatLog');

  function renderMessage(m) {
    const el = document.createElement('div');
    el.className = 'msg' + (m.sys ? ' is-sys' : m.isMe ? ' is-me' : '');
    el.innerHTML = `
      <span class="av">${m.sys ? '' : avatarSVG(m, 26)}</span>
      <div class="msg-body">
        <div class="msg-head">
          <span class="msg-name">${escapeHtml(m.name)}</span>
          <span class="msg-time">${timeStr(m.ts)}</span>
        </div>
        <div class="msg-text">${escapeHtml(m.text)}</div>
      </div>`;
    chatLog.appendChild(el);
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  function pushMessage(msg) {
    state.messages.push(msg);
    renderMessage(msg);
  }

  function systemMessage(text) {
    pushMessage({ sys: true, text, ts: Date.now() });
  }

  function submitChat(text) {
    const t = (text || '').trim();
    if (!t) return;
    hideHint();

    if (state.mode === 'live') {
      Live.sendMessage(t);
    } else {
      pushMessage({ id: 'm' + Date.now(), name: me.name, shape: me.shape, color: me.color, text: t, ts: Date.now(), isMe: true });
    }
    say(me, t.length > 40 ? t.slice(0, 38) + '…' : t, 4600);
    if (state.mode === 'demo') scheduleReply(t);
    $('#chatInput').value = '';
  }

  /* ── 데모용 친구 피클 응답 ── */
  const REPLY_RULES = [
    { re: /회의|안건|미팅|회의실|브리핑/, zone: 'meeting', lines: ['회의실로 자리 잡을게요! 화이트보드에 안건 붙여둘게요 🗒️', '네, 회의실에서 10분 뒤에 봬요. 준비해둘게요!', '안건 확인했어요. 회의실 조명부터 켤게요 💡'] },
    { re: /커피|라떼|차|음료|간식|쉬|휴식/, zone: 'lounge', lines: ['라운지에 방금 내렸어요 ☕ 드실래요?', '따뜻한 거 한 잔 들고 갈게요!', '소파 자리 비워둘게요. 5분만 쉬어요 🌿'] },
    { re: /수고|고마|최고|잘했|멋지|사랑/, zone: null, lines: ['칭찬 감사해요! 오늘도 화이팅 💛', '헤헤, 그 말만으로 힘이 나요 ✨', '제가 더 감사하죠! 다음 일도 맡겨주세요 🥒'] },
    { re: /안녕|하이|반가|헬로/, zone: null, lines: ['안녕하세요! 오늘은 뭐부터 도와드릴까요?', '반가워요 🥒 사무실은 늘 열려 있어요!', '어서 오세요! 자리 정리해둘게요 ✨'] },
    { re: /할 ?일|투두|todo|일정|계획|정리/, zone: null, lines: ['메모 보드에 세 개만 먼저 정리해볼까요? 📋', '오늘 할 일은 메모 보드에 붙여뒀어요. 같이 볼까요?', '우선순위대로 줄 세워볼게요!'] },
    { re: /초대|친구|함께|같이|방/, zone: 'lobby', lines: ['피클 탭에서 방 코드를 복사하면 친구 피클도 들어올 수 있어요!', '로비에서 손님 맞을 준비 하고 있을게요 🚪', '같이 일할 피클이 늘면 좋죠!'] },
    { re: /누구|몇|사람|인원/, zone: null, lines: [`지금 사무실에 ${all().length}명이 있어요!`, '오늘은 다들 부지런하네요 ㅎㅎ'] },
    { re: /작업|집중|일해|업무/, zone: 'desk', lines: ['작업실에 자리 잡았어요. 집중 모드 켤게요 ⌨️', '조용한 자리로 안내할게요!'] },
    { re: /고생|힘들|졸려|피곤/, zone: 'lounge', lines: ['잠깐 쉬어가요. 라운지에 물 떠올게요 💧', '무리하지 마세요. 제가 남은 일 정리해둘게요!'] }
  ];
  const FALLBACK_LINES = ['네! 바로 확인해볼게요 🔎', '좋아요, 그렇게 해둘게요 ✨', '확인했습니다. 다른 것도 알려주세요!', '그거라면 자신 있어요 🥒', '잠깐만요, 지금 정리해서 알려드릴게요!'];

  let replyTimer = null;
  function scheduleReply(text) {
    clearTimeout(replyTimer);
    const rule = REPLY_RULES.find(r => r.re.test(text));
    const line = rule ? pick(rule.lines) : pick(FALLBACK_LINES);
    const speaker = pick(sims);
    if (!speaker) return;

    replyTimer = setTimeout(() => {
      const zone = rule && rule.zone ? ZONES[rule.zone] : null;
      if (zone) {
        const [sx, sy] = pick(zone.spots || [[zone.spot.x, zone.spot.y]]);
        const p = freeSpot(sx, sy, 30, speaker);
        moveTo(speaker, p.x, p.y);
        setTimeout(() => say(speaker, line, 5200), 900);
      } else {
        // 내 근처로 와서 대답
        const p = freeSpot(me.x, me.y + 78, 46, speaker);
        moveTo(speaker, p.x, p.y);
        setTimeout(() => say(speaker, line, 5200), 900);
      }
      setTimeout(() => pushMessage({ id: 's' + Date.now(), name: speaker.name, shape: speaker.shape, color: speaker.color, text: line, ts: Date.now() }), zone ? 1000 : 620);
    }, rand(700, 1400));
  }

  /* ─────────────────────────────────────────────
     12. 메모 보드
     ───────────────────────────────────────────── */
  function loadMemos() {
    if (state.memos) return state.memos;
    return [
      { id: 'a1', text: '오늘 안건: 새 프로젝트 킥오프', done: false },
      { id: 'a2', text: '회의실 화이트보드 정리하기', done: false },
      { id: 'a3', text: '라운지 커피 원두 주문', done: true }
    ];
  }

  function saveMemos() {
    if (state.mode === 'live') return;
    store.set('memos', state.memos);
  }

  function renderMemos() {
    const list = $('#memoList');
    const memos = state.memos;
    $('#memoBadge').textContent = memos.filter(m => !m.done).length;
    $('#memoSummary').textContent = `${memos.length}개 · 남은 일 ${memos.filter(m => !m.done).length}개`;

    if (!memos.length) {
      list.innerHTML = `<div class="memo-empty">아직 비어 있어요.<br>안건이나 할 일을 적으면<br>회의실 화이트보드에 붙습니다.</div>`;
      return;
    }
    list.innerHTML = '';
    memos.forEach(m => {
      const el = document.createElement('div');
      el.className = 'memo' + (m.done ? ' is-done' : '');
      el.dataset.id = m.id;
      el.innerHTML = `
        <button class="check" type="button" aria-label="완료 표시"><svg viewBox="0 0 24 24"><path d="M4 12.5 9.5 18 20 6.5" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <span class="txt">${escapeHtml(m.text)}</span>
        <button class="del" type="button" aria-label="삭제">×</button>`;
      el.querySelector('.check').addEventListener('click', () => toggleMemo(m.id));
      el.querySelector('.del').addEventListener('click', () => removeMemo(m.id));
      list.appendChild(el);
    });
  }

  function addMemo(text) {
    const t = text.trim();
    if (!t) return;
    const memo = { id: 'm' + Date.now().toString(36), text: t, done: false };
    state.memos.push(memo);
    renderMemos();
    saveMemos();
    if (state.mode === 'live') Live.addMemo(memo);
    hideHint();
    toast('메모를 화이트보드에 붙였어요 📋');
    if (state.mode === 'demo' && sims.length && Math.random() < 0.5) {
      const f = pick(sims);
      const p = freeSpot(ZONES.meeting.spot.x, ZONES.meeting.spot.y, 50, f);
      moveTo(f, p.x, p.y);
      setTimeout(() => say(f, pick(['새 안건 확인했어요! 회의실에 붙여둘게요 📌', '메모 봤어요. 우선순위 같이 정해봐요!']), 4200), 2200);
    }
  }

  function toggleMemo(id) {
    const m = state.memos.find(x => x.id === id);
    if (!m) return;
    m.done = !m.done;
    renderMemos();
    saveMemos();
    if (state.mode === 'live') Live.updateMemo(id, m.done);
  }

  function removeMemo(id) {
    state.memos = state.memos.filter(x => x.id !== id);
    renderMemos();
    saveMemos();
    if (state.mode === 'live') Live.removeMemo(id);
  }

  /* ─────────────────────────────────────────────
     13. 피클 목록 · 방 코드
     ───────────────────────────────────────────── */
  function renderPeople() {
    const list = $('#peopleList');
    const members = all();
    $('#peopleBadge').textContent = members.length;
    list.innerHTML = '';
    members.forEach(m => {
      const z = zoneAt(m.x, m.y);
      const el = document.createElement('div');
      el.className = 'person';
      el.innerHTML = `
        <span class="av">${avatarSVG(m, 30)}</span>
        <div class="info">
          <div class="nm">${escapeHtml(m.name)}${m.isMe ? '<span class="me-tag">나</span>' : ''}</div>
          <div class="st">${zoneName(z)}${m.target ? ' · 이동 중' : z ? ' · ' + ZONES[z].status : ''}</div>
        </div>
        <button class="call" type="button" ${m.isMe ? 'disabled' : ''}>부르기</button>`;
      el.querySelector('.call').addEventListener('click', () => callMember(m));
      list.appendChild(el);
    });
  }

  function callMember(m) {
    if (m.isMe) return;
    const z = zoneAt(me.x, me.y);
    const p = freeSpot(me.x, me.y + 64, 46, m);
    moveTo(m, p.x, p.y);
    say(m, pick([`부르셨어요? 지금 갈게요!`, `${z ? ZONES[z].name : '거기'}로 바로 갈게요 🏃`, '네! 도착했어요 😊']), 3600);
    flashZone(z);
  }

  function roomCode() { return state.room; }

  function inviteLink() {
    const u = new URL(location.href);
    u.search = '';
    u.searchParams.set('room', roomCode());
    return u.toString();
  }

  async function copyText(text, okMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); ta.remove();
      }
      toast(okMsg);
    } catch {
      toast('복사가 막혀 있어요: ' + text);
    }
  }

  /* ─────────────────────────────────────────────
     14. 실시간 DB (Firebase Realtime Database)
     ───────────────────────────────────────────── */
  const Live = {
    on: false,
    db: null,
    refs: [],
    room: '',
    publishTimer: 0,
    lastSent: { x: -1, y: -1 },

    async connect(cfg) {
      const { databaseURL } = cfg;
      if (!databaseURL) throw new Error('Database URL이 필요합니다.');
      if (!/^https:\/\/[\w.-]+(:\d+)?(\.firebaseio\.com|\.firebasedatabase\.app)/.test(databaseURL)) {
        throw new Error('URL 형식이 올바르지 않습니다. (예: https://xxx-default-rtdb.firebaseio.com)');
      }

      await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
      await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js');
      if (typeof firebase === 'undefined') throw new Error('Firebase SDK를 불러오지 못했습니다.');

      const fb = window.firebase;
      const appCfg = { databaseURL };
      ['apiKey', 'authDomain', 'projectId', 'appId'].forEach(k => { if (cfg[k]) appCfg[k] = cfg[k]; });
      if (!fb.apps.length) fb.initializeApp(appCfg);
      const db = fb.database(appCfg.databaseURL);

      // 연결 확인
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('응답이 없습니다. URL과 규칙(read/write 허용)을 확인해 주세요.')), 8000);
        db.ref('.info/connected').once('value', s => { clearTimeout(t); resolve(s.val()); }, err => { clearTimeout(t); reject(err); });
      });

      this.on = true;
      this.db = db;
      this.room = cfg.room || state.room;
      state.room = this.room;
      state.mode = 'live';

      const base = db.ref('rooms/' + this.room);
      this.base = base;

      // 내 접속 정보
      const myRef = base.child('presence/' + state.uid);
      this.myRef = myRef;
      myRef.onDisconnect().remove();
      this.publish(true);

      // 접속자 목록
      const onPresence = base.child('presence').on('value', snap => {
        const val = snap.val() || {};
        remote.clear();
        Object.entries(val).forEach(([id, p]) => {
          if (id === state.uid) return;
          remote.set(id, {
            id, name: p.name || '피클', shape: p.shape || 'ㅁ', color: p.color || COLORS[0],
            x: Number(p.x) || ZONES.lobby.spot.x, y: Number(p.y) || ZONES.lobby.spot.y,
            tx: Number(p.x) || 0, ty: Number(p.y) || 0, target: null, bubble: null, dir: 1, zone: null
          });
        });
        syncCritters();
        renderPeople();
      });
      this.refs.push([base.child('presence'), 'value', onPresence]);

      // 메시지
      const onMsg = base.child('messages').limitToLast(60).on('child_added', snap => {
        const m = snap.val();
        if (!m) return;
        pushMessage({ id: snap.key, name: m.name, shape: m.shape, color: m.color, text: m.text, ts: m.ts || Date.now(), isMe: m.uid === state.uid });
      });
      this.refs.push([base.child('messages'), 'child_added', onMsg]);

      // 메모
      const onMemo = base.child('memos').on('value', snap => {
        const val = snap.val() || {};
        state.memos = Object.entries(val).map(([id, v]) => ({ id, text: v.text, done: !!v.done }));
        renderMemos();
      });
      this.refs.push([base.child('memos'), 'value', onMemo]);

      syncCritters();
      renderPeople();
      this.setModeUI('live');
      toast('실시간 사무실에 연결됐어요 🎉');
    },

    publish(force) {
      if (!this.on || !this.myRef) return;
      const now = performance.now();
      if (!force && now - this.publishTimer < 260) return;
      this.publishTimer = now;
      if (!force && Math.abs(me.x - this.lastSent.x) < 1.2 && Math.abs(me.y - this.lastSent.y) < 1.2) return;
      this.lastSent = { x: me.x, y: me.y };
      this.myRef.set({
        name: me.name, shape: me.shape, color: me.color,
        x: Math.round(me.x), y: Math.round(me.y),
        zone: zoneAt(me.x, me.y) || '', ts: Date.now()
      });
    },

    sendMessage(text) {
      this.base.child('messages').push({ uid: state.uid, name: me.name, shape: me.shape, color: me.color, text, ts: Date.now() });
    },

    addMemo(memo) { this.base.child('memos/' + memo.id).set({ text: memo.text, done: false }); },
    updateMemo(id, done) { this.base.child('memos/' + id).update({ done }); },
    removeMemo(id) { this.base.child('memos/' + id).remove(); },

    disconnect() {
      this.refs.forEach(([ref, ev, cb]) => { try { ref.off(ev, cb); } catch { /* noop */ } });
      this.refs = [];
      if (this.myRef) { try { this.myRef.remove(); this.myRef.onDisconnect().cancel(); } catch { /* noop */ } }
      this.on = false; this.db = null; this.base = null; this.myRef = null;
      remote.clear();
      state.mode = 'demo';
      syncCritters();
      renderPeople();
      this.setModeUI('demo');
    },

    setModeUI(mode) {
      const pill = $('#connPill'), text = $('#connText');
      if (mode === 'live') {
        pill.classList.add('is-live'); pill.classList.remove('is-error');
        text.textContent = '실시간 연결';
        $('#modeLabel').textContent = '실시간 · ' + state.room;
        $('#roomNote').textContent = '실시간 연결 중이에요. 같은 방 코드로 들어온 피클과 지금 함께 있습니다.';
      } else {
        pill.classList.remove('is-live'); pill.classList.remove('is-error');
        text.textContent = '데모 모드';
        $('#modeLabel').textContent = '데모 모드';
        $('#roomNote').textContent = '데모 모드예요. DB를 연결하면 같은 코드로 들어온 친구 피클과 실시간으로 만날 수 있어요.';
      }
      $('#dbOff').hidden = mode !== 'live';
    }
  };

  const scriptCache = new Map();
  function loadScript(src) {
    if (scriptCache.has(src)) return scriptCache.get(src);
    const p = new Promise((resolve, reject) => {
      if (document.querySelector(`script[data-src="${src}"]`)) return resolve();
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.dataset.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('SDK 로드 실패: ' + src));
      document.head.appendChild(s);
      setTimeout(() => reject(new Error('SDK 로드 시간 초과')), 12000);
    });
    scriptCache.set(src, p);
    return p;
  }

  /* ─────────────────────────────────────────────
     15. 데모 친구 피클
     ───────────────────────────────────────────── */
  const FRIENDS = [
    { name: '루미', shape: 'ㅇ', color: '#B9A6F5', home: 'lounge', at: { x: 150, y: 656 } },
    { name: '보리', shape: 'ㄴ', color: '#8FD9B6', home: 'desk', at: { x: 140, y: 330 } },
    { name: '콩이', shape: 'ㅅ', color: '#FFB59E', home: 'meeting', at: { x: 620, y: 300 } },
    { name: '도토리', shape: 'ㅎ', color: '#FFD37A', home: 'meeting', at: { x: 852, y: 330 } },
    { name: '하루', shape: 'ㅂ', color: '#F7A8C4', home: 'lobby', at: { x: 838, y: 610 } },
    { name: '모모', shape: 'ㄷ', color: '#9EC5F5', home: 'desk', at: { x: 392, y: 330 } }
  ];

  const CHATTER = [
    '회의실 화이트보드 정리해뒀어요 ✨',
    '라운지에 커피 내렸어요 ☕',
    '오늘 안건은 세 개면 충분할 것 같아요',
    '작업실 조명 좀 밝혔어요 💡',
    '이거 먼저 끝내고 같이 쉬어요!',
    '로비에 택배 왔어요 📦',
    '메모 보드에 하나 추가해뒀어요 📋',
    '10분 뒤에 회의실에서 봬요 🕙'
  ];

  function initSims() {
    sims.length = 0;
    FRIENDS.forEach((f, i) => {
      const home = ZONES[f.home];
      const m = {
        id: 'sim' + i,
        name: f.name, shape: f.shape, color: f.color,
        x: f.at ? f.at.x : home.spot.x + rand(-90, 90),
        y: f.at ? f.at.y : home.spot.y + rand(-40, 40),
        target: null, bubble: null, dir: 1, zone: f.home,
        phase: rand(0, 6), home: f.home
      };
      sims.push(m);
    });
    syncCritters();
    scheduleWander();
  }

  let wanderTimers = [];
  function scheduleWander() {
    wanderTimers.forEach(clearTimeout);
    wanderTimers = [];
    const loop = () => {
      if (state.mode !== 'demo') return;
      const m = pick(sims);
      if (m && !m.target) {
        const key = Math.random() < 0.68 ? m.home : pick(ZONE_KEYS);
        const z = ZONES[key];
        const [sx, sy] = pick(z.spots || [[z.spot.x, z.spot.y]]);
        const p = freeSpot(sx, sy, 34, m);
        moveTo(m, p.x, p.y);
        if (Math.random() < 0.42) setTimeout(() => say(m, pick(CHATTER), 3600), 2600);
      }
      wanderTimers.push(setTimeout(loop, rand(3200, 7200)));
    };
    wanderTimers.push(setTimeout(loop, rand(2400, 4200)));
  }

  /* ─────────────────────────────────────────────
     16. 내 피클 꾸미기
     ───────────────────────────────────────────── */
  let draft = { name: me.name, shape: me.shape, color: me.color };

  function openMeDialog() {
    draft = { name: me.name, shape: me.shape, color: me.color };
    $('#fName').value = draft.name;

    const grid = $('#shapeGrid');
    grid.innerHTML = '';
    SHAPE_KEYS.forEach(k => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.shape = k;
      b.innerHTML = `<svg viewBox="0 0 100 100">${shapeMarkup(k, draft.color)}</svg>`;
      b.addEventListener('click', () => {
        draft.shape = k;
        $$('#shapeGrid button').forEach(x => x.classList.toggle('is-sel', x.dataset.shape === k));
        drawPreview();
      });
      grid.appendChild(b);
    });

    const row = $('#colorRow');
    row.innerHTML = '';
    COLORS.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.background = c;
      b.dataset.color = c;
      b.addEventListener('click', () => {
        draft.color = c;
        $$('#colorRow button').forEach(x => x.classList.toggle('is-sel', x.dataset.color === c));
        $$('#shapeGrid button').forEach(x => {
          x.innerHTML = `<svg viewBox="0 0 100 100">${shapeMarkup(x.dataset.shape, c)}</svg>`;
        });
        drawPreview();
      });
      row.appendChild(b);
    });

    syncMeDialogSel();
    drawPreview();
    $('#meDialog').showModal();
    setTimeout(() => $('#fName').focus(), 60);
  }

  function syncMeDialogSel() {
    $$('#shapeGrid button').forEach(x => x.classList.toggle('is-sel', x.dataset.shape === draft.shape));
    $$('#colorRow button').forEach(x => x.classList.toggle('is-sel', x.dataset.color === draft.color));
  }

  function drawPreview() {
    $('#mePreview').innerHTML = `<svg viewBox="0 0 100 100">${shapeMarkup(draft.shape, draft.color)}</svg>`;
  }

  function applyMe() {
    me.name = (draft.name || '미미').slice(0, 8);
    me.shape = draft.shape;
    me.color = draft.color;
    store.set('me', { name: me.name, shape: me.shape, color: me.color });
    if (me.shapeEl) me.shapeEl.innerHTML = shapeMarkup(me.shape, me.color);
    if (me.nameEl) me.nameEl.textContent = me.name;
    updateStatus();
    renderPeople();
    if (Live.on) Live.publish(true);
    toast('내 피클을 저장했어요 ✨');
  }

  /* ─────────────────────────────────────────────
     17. DB 다이얼로그
     ───────────────────────────────────────────── */
  const DB_FIELDS = ['databaseURL', 'apiKey', 'authDomain', 'projectId', 'appId'];

  function savedDb() { return store.get('db', null) || {}; }

  function openDbDialog() {
    const saved = Object.assign({}, CFG.firebase || {}, savedDb());
    $('#fDbUrl').value = saved.databaseURL || '';
    $('#fApiKey').value = saved.apiKey || '';
    $('#fAuthDomain').value = saved.authDomain || '';
    $('#fProjectId').value = saved.projectId || '';
    $('#fAppId').value = saved.appId || '';
    $('#fRoom').value = state.room;
    $('#dbStatus').textContent = '';
    $('#dbStatus').className = 'dlg-status';
    $('#dbOff').hidden = !Live.on;
    $('#dbDialog').showModal();
  }

  async function handleDbSubmit(e) {
    e.preventDefault();
    const cfg = {
      databaseURL: $('#fDbUrl').value.trim(),
      apiKey: $('#fApiKey').value.trim(),
      authDomain: $('#fAuthDomain').value.trim(),
      projectId: $('#fProjectId').value.trim(),
      appId: $('#fAppId').value.trim(),
      room: ($('#fRoom').value.trim() || 'PICKLE-OFFICE').toUpperCase()
    };
    if (!cfg.databaseURL) {
      setDbStatus('Database URL을 입력해 주세요. (비워두면 데모 모드로 계속 동작합니다)', 'err');
      return;
    }
    const btn = $('#dbConnect');
    btn.disabled = true;
    btn.textContent = '연결 중…';
    setDbStatus('Firebase에 접속하는 중입니다…', '');
    try {
      dbCache.cfg = cfg;
      store.set('db', { databaseURL: cfg.databaseURL, apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId, appId: cfg.appId });
      await Live.connect(cfg);
      setDbStatus('연결됐습니다! 같은 방 코드로 들어온 피클과 실시간으로 만납니다.', 'ok');
      setTimeout(() => $('#dbDialog').close(), 900);
    } catch (err) {
      setDbStatus('연결 실패: ' + (err && err.message ? err.message : err), 'err');
    } finally {
      btn.disabled = false;
      btn.textContent = '연결하기';
    }
  }

  const dbCache = { cfg: null };

  function setDbStatus(msg, kind) {
    const el = $('#dbStatus');
    el.textContent = msg;
    el.className = 'dlg-status' + (kind ? ' ' + kind : '');
  }

  /* ─────────────────────────────────────────────
     18. 이벤트 연결
     ───────────────────────────────────────────── */
  function bindEvents() {
    const svg = svgEl();

    // 맵 클릭 → 이동
    svg.addEventListener('click', e => {
      hideHint();
      const pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      const m = svg.getScreenCTM();
      if (!m) return;
      const p = pt.matrixTransform(m.inverse());
      const zoneG = e.target.closest('.zone');
      if (zoneG && e.target.tagName !== 'svg') {
        goToZone(zoneG.dataset.zone);
      } else {
        moveTo(me, p.x, p.y);
        ripple(p.x, p.y);
      }
    });

    $('#btnZoom').addEventListener('click', () => {
      if (cam.follow) focusFull(); else { focusFollow(); toast('미미를 따라가는 중이에요'); }
    });

    // 탭
    $$('.tab').forEach(tab => {
      tab.addEventListener('click', () => {
        $$('.tab').forEach(t => { t.classList.remove('is-active'); t.setAttribute('aria-selected', 'false'); });
        tab.classList.add('is-active');
        tab.setAttribute('aria-selected', 'true');
        $$('.tab-panel').forEach(p => p.classList.remove('is-active'));
        const panel = $('#panel-' + tab.dataset.tab);
        panel.classList.add('is-active');
        panel.hidden = false;
        $$('.tab-panel').forEach(p => { if (p !== panel) p.hidden = true; });
        if (tab.dataset.tab === 'people') renderPeople();
      });
    });
    $$('.tab-panel').forEach(p => { if (!p.classList.contains('is-active')) p.hidden = true; });

    // 채팅
    $('#chatForm').addEventListener('submit', e => { e.preventDefault(); submitChat($('#chatInput').value); });
    $('#quickRow').addEventListener('click', e => {
      const b = e.target.closest('.chip');
      if (b) submitChat(b.textContent);
    });

    // 메모
    $('#memoForm').addEventListener('submit', e => {
      e.preventDefault();
      const input = $('#memoInput');
      addMemo(input.value);
      input.value = '';
      input.focus();
    });
    $('#memoClearDone').addEventListener('click', () => {
      state.memos = state.memos.filter(m => !m.done);
      renderMemos(); saveMemos();
      toast('완료한 메모를 정리했어요');
    });

    // 피클 탭
    $('#copyRoom').addEventListener('click', () => copyText(roomCode(), '방 코드를 복사했어요: ' + roomCode()));
    $('#btnInvite').addEventListener('click', () => copyText(inviteLink(), '초대 링크를 복사했어요'));
    $('#btnMe').addEventListener('click', openMeDialog);

    // DB
    $('#btnDb').addEventListener('click', openDbDialog);
    $('#dbForm').addEventListener('submit', handleDbSubmit);
    $('#dbCancel').addEventListener('click', () => $('#dbDialog').close());
    $('#dbOff').addEventListener('click', () => {
      Live.disconnect();
      store.del('db');
      setDbStatus('연결을 해제하고 데모 모드로 돌아왔습니다.', '');
      setTimeout(() => $('#dbDialog').close(), 700);
    });

    // 내 피클
    $('#meForm').addEventListener('submit', e => {
      e.preventDefault();
      draft.name = $('#fName').value;
      applyMe();
      $('#meDialog').close();
    });
    $('#fName').addEventListener('input', e => { draft.name = e.target.value; });
    $('#meCancel').addEventListener('click', () => $('#meDialog').close());

    // 기타
    window.addEventListener('resize', () => { /* viewBox 갱신은 루프에서 */ });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { $$('dialog[open]').forEach(d => d.close()); }
    });

    // 초기 진입 시 한 번 인사
    setTimeout(() => {
      if (state.mode === 'demo' && sims.length) {
        const f = sims[0];
        const p = freeSpot(me.x + 118, me.y + 62, 24, f);
        moveTo(f, p.x, p.y);
      }
    }, 1600);
  }

  /* ─────────────────────────────────────────────
     19. 부팅
     ───────────────────────────────────────────── */
  function tickClock() {
    const d = new Date();
    $('#statusClock').textContent = d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  function boot() {
    buildFurniture();
    buildZoneLabels();
    buildZoneChips();

    me.x = ZONES.desk.spot.x;
    me.y = ZONES.desk.spot.y;
    me.phase = 0;

    createCritter(me);
    initSims();

    state.memos = loadMemos();
    renderMemos();
    renderPeople();
    updateStatus();
    tickClock();
    setInterval(tickClock, 20000);

    $('#roomCode').textContent = state.room;

    bindEvents();

    pushMessage({ sys: true, text: '피클 합동 비서실 · 오피스 맵', ts: Date.now() });
    pushMessage({
      id: 'hello', name: me.name, shape: me.shape, color: me.color,
      text: '안녕하세요! 맵의 빈 곳이나 구역을 누르면 제가 걸어갑니다 🥒 아래에서 말도 걸어보세요.',
      ts: Date.now()
    });
    systemMessage('지금은 데모 모드 — 친구 피클들은 시뮬레이션이에요.');

    Live.setModeUI('demo');
    tickClock();

    // 저장된 DB 설정이 있으면 연결 시도
    const saved = savedDb();
    if (saved && saved.databaseURL) {
      setDbStatus('저장된 설정으로 연결하는 중…', '');
      Live.connect(Object.assign({ room: state.room }, saved)).catch(err => {
        Live.setModeUI('demo');
        console.warn('[pickle-office] DB 연결 실패:', err);
      });
    }

    rafId = requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
