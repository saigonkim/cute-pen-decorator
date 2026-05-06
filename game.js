// ===================================================
// 비즈펜 꾸미기 게임 — game.js
// 핀(rod) 위에 비즈 파츠 3개를 꽂는 방식
// ===================================================

// ── 테마 데이터 ──────────────────────────────────
const THEMES = {
  rabbit: {
    label: '토끼 펜', pen: 'assets/rabbit_pen.png',
    parts: [
      { id: 'apple',  label: '사과',   src: 'assets/rabbit_apple.png' },
      { id: 'banana', label: '바나나', src: 'assets/rabbit_banana.png' },
      { id: 'heart',  label: '하트',   src: 'assets/rabbit_heart.png' },
      { id: 'bread',  label: '식빵',   src: 'assets/rabbit_bread.png' },
      { id: 'gim',    label: '김',     src: 'assets/rabbit_gim.png' },
      { id: 'carrot', label: '당근',   src: 'assets/rabbit_carrot.png' },
    ]
  },
  dessert: {
    label: '디저트 펜', pen: 'assets/dessert_pen.png',
    parts: [
      { id: 'pizza',    label: '피자',     src: 'assets/dessert_pizza.png' },
      { id: 'cup',      label: '음료컵',   src: 'assets/dessert_cup.png' },
      { id: 'lollipop', label: '막대사탕', src: 'assets/dessert_lollipop.png' },
      { id: 'mochi_g',  label: '초록모찌', src: 'assets/dessert_mochi_green.png' },
      { id: 'paperbag', label: '종이봉투', src: 'assets/dessert_paperbag.png' },
      { id: 'donut',    label: '도넛',     src: 'assets/dessert_donut.png' },
    ]
  },
  summer: {
    label: '여름 펜', pen: 'assets/summer_pen.png',
    parts: [
      { id: 'strawberry', label: '딸기',     src: 'assets/summer_strawberry.png' },
      { id: 'lemon',      label: '레몬',     src: 'assets/summer_lemon.png' },
      { id: 'watermelon', label: '수박',     src: 'assets/summer_watermelon.png' },
      { id: 'mochi_p',    label: '핑크모찌', src: 'assets/summer_mochi_pink.png' },
      { id: 'peach',      label: '복숭아',   src: 'assets/summer_peach.png' },
      { id: 'icecream',   label: '아이스크림', src: 'assets/summer_icecream.png' },
    ]
  },
  nature: {
    label: '자연 펜', pen: 'assets/nature_pen.png',
    parts: [
      { id: 'turtle_g', label: '초록거북', src: 'assets/nature_turtle_green.png' },
      { id: 'turtle_p', label: '핑크거북', src: 'assets/nature_turtle_pink.png' },
      { id: 'turtle_b', label: '파란거북', src: 'assets/nature_turtle_blue.png' },
      { id: 'fig',      label: '무화과',   src: 'assets/nature_fig.png' },
      { id: 'melon',    label: '수박(통)', src: 'assets/nature_watermelon_whole.png' },
      { id: 'clover',   label: '네잎클로버', src: 'assets/nature_clover.png' },
    ]
  }
};

// 핀(rod) 위 비즈 슬롯 위치
// 비즈펜 이미지에서 핀은 이미지 상단 ~10%~45% 구간을 차지함
// 캔버스 높이 기준 %, left는 펜 중앙(50%) 고정
// 슬롯 0: 핀 하단(배럴 바로 위), 슬롯 1: 핀 중간, 슬롯 2: 핀 상단
const SLOT_POSITIONS = [
  { topPct: 22, leftPct: 50 },  // 슬롯 0: 핀 상단 (캐릭터 얼굴 바로 아래)
  { topPct: 32, leftPct: 50 },  // 슬롯 1: 핀 중간
  { topPct: 42, leftPct: 50 },  // 슬롯 2: 핀 하단 (배럴 바로 위)
];
const MAX_BEADS = 3;
// ── Canvas 배경 제거 ───────────────────────────────
// 이미지의 밝은 배경(흰/회색 체커보드 등)을 투명으로 변환
// threshold: 이 밝기 이상이면 배경으로 판단 (0~255)
const bgRemovedCache = {};

function removeBg(src, threshold = 180) {
  if (bgRemovedCache[src]) return Promise.resolve(bgRemovedCache[src]);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width  = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      let data;
      try { data = ctx.getImageData(0, 0, canvas.width, canvas.height); }
      catch(e) { return resolve(src); } // CORS 차단 시 원본 사용
      const d = canvas.width;
      const h = canvas.height;
      const px = data.data;

      // 가장자리 여러 픽셀 샘플로 배경색 감지 (체커보드 두 가지 회색 모두 캐치)
      const samplePts = [];
      for (let s = 0; s < 10; s++) {
        const x1 = Math.floor(d * s / 10), y1 = 0;
        const x2 = Math.floor(d * s / 10), y2 = h - 1;
        const x3 = 0, y3 = Math.floor(h * s / 10);
        const x4 = d - 1, y4 = Math.floor(h * s / 10);
        [x1,x2,x3,x4].forEach((x,i) => {
          const y = [y1,y2,y3,y4][i];
          const idx = (y * d + x) * 4;
          samplePts.push([px[idx], px[idx+1], px[idx+2]]);
        });
      }
      // 밝은 샘플들만 (threshold 이상) 배경 후보로 사용
      const bgCandidates = samplePts.filter(c => c[0] > threshold && c[1] > threshold && c[2] > threshold);

      if (bgCandidates.length < 5) {
        // 배경이 어두운 경우 원본 반환
        bgRemovedCache[src] = src; return resolve(src);
      }

      // 배경색 범위: min~max로 넉넉하게 잡기
      const minR = Math.min(...bgCandidates.map(c=>c[0])) - 15;
      const maxR = Math.max(...bgCandidates.map(c=>c[0])) + 15;
      const minG = Math.min(...bgCandidates.map(c=>c[1])) - 15;
      const maxG = Math.max(...bgCandidates.map(c=>c[1])) + 15;
      const minB = Math.min(...bgCandidates.map(c=>c[2])) - 15;
      const maxB = Math.max(...bgCandidates.map(c=>c[2])) + 15;

      for (let i = 0; i < px.length; i += 4) {
        const r = px[i], g = px[i+1], b = px[i+2];
        if (r >= minR && r <= maxR && g >= minG && g <= maxG && b >= minB && b <= maxB && r > threshold) {
          px[i+3] = 0;
        }
      }
      ctx.putImageData(data, 0, 0);
      const url = canvas.toDataURL('image/png');
      bgRemovedCache[src] = url;
      resolve(url);
    };
    img.onerror = () => { bgRemovedCache[src] = src; resolve(src); };
    img.src = src;
  });
}

// 여러 이미지를 병렬로 배경 제거
async function removeBgAll(srcs) {
  return Promise.all(srcs.map(s => removeBg(s)));
}

// ── 상태 ─────────────────────────────────────────
let state = {
  active: false,
  theme:  'rabbit',
  slots:  [null, null, null],   // MAX_BEADS개
};
let dragPart   = null;
let touchPart  = null;
let ghostEl    = null;

// ── 파티클 ───────────────────────────────────────
function createParticles() {
  const container = document.getElementById('particles');
  const colors = ['#ffb3c6','#c77dff','#ffe066','#72efdd','#ffd6e7'];
  for (let i = 0; i < 28; i++) {
    const el = document.createElement('div');
    el.className = 'particle';
    const size = Math.random() * 14 + 6;
    el.style.cssText = `width:${size}px;height:${size}px;left:${Math.random()*100}%;background:${colors[Math.floor(Math.random()*colors.length)]};animation-duration:${Math.random()*12+8}s;animation-delay:${Math.random()*10}s;`;
    container.appendChild(el);
  }
}

// ── 게임 시작/리셋 ───────────────────────────────
function toggleGame() {
  state.active ? resetGame() : startGame();
}

function startGame() {
  state.active = true;
  state.theme  = 'rabbit';
  state.slots  = [null, null, null];
  document.getElementById('landing').style.display  = 'none';
  document.getElementById('gameArea').style.display = 'flex';
  const btn = document.getElementById('btnStart');
  btn.querySelector('.btn-icon').textContent  = '🔄';
  btn.querySelector('.btn-label').textContent = 'RESET GAME';
  renderPenList();
  renderTheme('rabbit');
}

function resetGame() {
  state.theme  = 'rabbit';
  state.slots  = [null, null, null];
  state.active = false;
  document.getElementById('gameArea').style.display = 'none';
  document.getElementById('landing').style.display  = 'flex';
  const btn = document.getElementById('btnStart');
  btn.querySelector('.btn-icon').textContent  = '✨';
  btn.querySelector('.btn-label').textContent = 'START GAME';
  updateFooter();
}

// ── 펜 목록 렌더 ─────────────────────────────────
function renderPenList() {
  const list = document.getElementById('penList');
  list.innerHTML = '';
  Object.keys(THEMES).forEach(key => {
    const t  = THEMES[key];
    const el = document.createElement('div');
    el.className = 'pen-thumb' + (key === state.theme ? ' active' : '');
    el.id        = `pen-thumb-${key}`;
    el.onclick   = () => selectTheme(key);
    el.innerHTML = `<img src="${t.pen}" alt="${t.label}"/><span class="pen-thumb-label">${t.label}</span>`;
    list.appendChild(el);
  });
}

function selectTheme(key) {
  if (state.theme === key) return;
  state.theme = key;
  state.slots = [null, null, null];
  document.querySelectorAll('.pen-thumb').forEach(el => el.classList.remove('active'));
  document.getElementById(`pen-thumb-${key}`)?.classList.add('active');
  renderTheme(key);
}

// ── 테마 전체 렌더 ───────────────────────────────
async function renderTheme(key) {
  const t = THEMES[key];
  document.getElementById('stageLabel').textContent = t.label;

  // 펜 이미지 배경 제거
  const penUrl = await removeBg(t.pen);
  document.getElementById('penMainImg').src = penUrl;

  // 파츠 이미지 배경 제거 (병렬)
  const partSrcs = t.parts.map(p => p.src);
  const cleanSrcs = await removeBgAll(partSrcs);
  // 캐시에 저장
  t.parts.forEach((p, i) => { bgRemovedCache[p.src] = cleanSrcs[i]; });

  renderSlots();
  renderParts();
  updateFooter();
}

// ── 비즈 슬롯 렌더 ───────────────────────────────
function renderSlots() {
  for (let i = 0; i < MAX_BEADS; i++) {
    const slot   = document.getElementById(`bslot-${i}`);
    const partId = state.slots[i];
    const pos    = SLOT_POSITIONS[i];
    slot.style.top  = pos.topPct + '%';
    slot.style.left = pos.leftPct + '%';

    if (partId) {
      const part    = THEMES[state.theme].parts.find(p => p.id === partId);
      const cleanSrc = bgRemovedCache[part.src] || part.src;
      slot.classList.add('filled');
      slot.querySelector('.bead-slot-ring').innerHTML = `
        <img src="${cleanSrc}" alt="${part.label}" />
        <button class="bead-remove-btn" onclick="removeBead(${i})" title="제거">✕</button>
      `;
    } else {
      slot.classList.remove('filled');
      slot.querySelector('.bead-slot-ring').innerHTML = `<span class="slot-plus">+</span>`;
    }
  }
  updateProgress();
}

function removeBead(i) {
  state.slots[i] = null;
  renderSlots();
  updateFooter();
}

function updateProgress() {
  const slotsFilled = Object.values(state.slots).filter(v => v !== null).length;
  document.getElementById('beadCount').innerText = `${slotsFilled} / ${MAX_BEADS} 비즈`;
  
  for (let i = 0; i < MAX_BEADS; i++) {
    const dot = document.getElementById(`bdot${i}`);
    if (i < slotsFilled) dot.classList.add('filled');
    else dot.classList.remove('filled');
  }

  const isFull = slotsFilled === MAX_BEADS;
  document.getElementById('beadCount').classList.toggle('full', isFull);
  
  if (isFull) {
    // 꽉 차면 폭죽 파티콜
    if (window.confetti) {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#ff8fab', '#c77dff', '#72efdd', '#ffe066']
      });
    }
    setTimeout(() => {
      document.getElementById('popupOverlay').style.display = 'flex';
    }, 400);
  }
}

// ── 파츠 패널 렌더 ───────────────────────────────
function renderParts() {
  const grid  = document.getElementById('partsGrid');
  const parts = THEMES[state.theme].parts;
  grid.innerHTML = '';
  parts.forEach(part => {
    const cleanSrc = bgRemovedCache[part.src] || part.src;
    const el       = document.createElement('div');
    el.className   = 'part-item';
    el.draggable   = true;
    el.id          = `part-${part.id}`;
    el.innerHTML   = `<img src="${cleanSrc}" alt="${part.label}"/><span class="part-label">${part.label}</span>`;
    el.addEventListener('dragstart', e => onPartDragStart(e, part));
    el.addEventListener('dragend',   onPartDragEnd);
    el.addEventListener('touchstart', e => onTouchStart(e, part), { passive: false });
    el.addEventListener('touchmove',  onTouchMove, { passive: false });
    el.addEventListener('touchend',   onTouchEnd,  { passive: false });
    grid.appendChild(el);
  });
}

// ── 파츠 좌우 스크롤 (모바일 화살표용) ────────────
function scrollParts(direction) {
  const grid = document.getElementById('partsGrid');
  if (grid) {
    grid.scrollBy({ left: direction * 150, behavior: 'smooth' });
  }
}


// ── 드래그 (데스크톱) ────────────────────────────
function onPartDragStart(e, part) {
  dragPart = part;
  e.dataTransfer.effectAllowed = 'copy';
  setTimeout(() => document.getElementById(`part-${part.id}`)?.classList.add('dragging'), 0);
}
function onPartDragEnd() {
  if (dragPart) document.getElementById(`part-${dragPart.id}`)?.classList.remove('dragging');
  dragPart = null;
  document.querySelectorAll('.bead-slot').forEach(s => s.classList.remove('drag-over'));
}
function onDragOver(e) {
  e.preventDefault();
  e.currentTarget.classList.add('drag-over');
}
function onDragLeave(e) {
  e.currentTarget.classList.remove('drag-over');
}
function onDrop(e, slotIdx) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  if (!dragPart) return;
  snapBead(dragPart.id, slotIdx);
}

// ── 터치 드래그 (모바일) ─────────────────────────
function onTouchStart(e, part) {
  touchPart = part;
  const t = e.touches[0];
  showGhost(part.src, t.clientX, t.clientY);
  document.getElementById(`part-${part.id}`)?.classList.add('dragging');
}
function onTouchMove(e) {
  if (!touchPart) return;
  e.preventDefault();
  const t = e.touches[0];
  moveGhost(t.clientX, t.clientY);
  highlightSlot(t.clientX, t.clientY);
}
function onTouchEnd(e) {
  if (!touchPart) return;
  const t = e.changedTouches[0];
  hideGhost();
  document.querySelectorAll('.bead-slot').forEach(s => s.classList.remove('drag-over'));
  const slotIdx = slotUnderPoint(t.clientX, t.clientY);
  if (slotIdx !== null) snapBead(touchPart.id, slotIdx);
  document.getElementById(`part-${touchPart.id}`)?.classList.remove('dragging');
  touchPart = null;
}
function slotUnderPoint(x, y) {
  for (let i = 0; i < MAX_BEADS; i++) {
    const s = document.getElementById(`bslot-${i}`);
    if (!s) continue;
    const r = s.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return i;
  }
  return null;
}
function highlightSlot(x, y) {
  for (let i = 0; i < MAX_BEADS; i++) {
    const s = document.getElementById(`bslot-${i}`);
    if (!s) continue;
    const r   = s.getBoundingClientRect();
    const hit = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    s.classList.toggle('drag-over', hit);
  }
}

// 고스트 이미지
function showGhost(src, x, y) {
  hideGhost();
  const g = document.getElementById('dragGhost');
  g.src = src; g.style.display = 'block';
  moveGhost(x, y);
  ghostEl = g;
}
function moveGhost(x, y) {
  if (!ghostEl) return;
  ghostEl.style.left = x + 'px'; ghostEl.style.top = y + 'px';
}
function hideGhost() {
  const g = document.getElementById('dragGhost');
  if (g) g.style.display = 'none';
  ghostEl = null;
}

// ── 비즈 스냅 ────────────────────────────────────
function snapBead(partId, slotIdx) {
  state.slots[slotIdx] = partId;
  renderSlots();
  const filled = state.slots.filter(Boolean).length;
  updateFooter();
  if (filled === MAX_BEADS) {
    setTimeout(showCompletionPopup, 400);
  }
}

// ── 완성 팝업 ────────────────────────────────────
function showCompletionPopup() {
  document.getElementById('popupOverlay').style.display = 'flex';
}
function closePopup() {
  document.getElementById('popupOverlay').style.display = 'none';
  // 모바일 기기에서 팝업 확인 후 하단 공유/다운로드 영역을 표시합니다.
  document.querySelector('.game-footer').classList.add('show-mobile');
}

// ── 푸터 버튼 상태 ───────────────────────────────
function updateFooter() {
  const full = state.slots.filter(Boolean).length === MAX_BEADS;
  document.getElementById('btnDownload').disabled = !full;
  document.getElementById('btnShare').disabled    = !full;

  // 비즈를 뺐을 경우(full이 아닐 경우) 다시 하단 영역 숨김
  if (!full) {
    document.querySelector('.game-footer').classList.remove('show-mobile');
  }
}

// ── 공통: 공유용 캔버스(카드) 생성 ────────────────────────
async function generateShareCanvas() {
  const canvas = document.getElementById('penCanvas');
  
  // 캡처 전에 불필요한 UI(X버튼, 점선 등) 숨김
  canvas.classList.add('exporting');
  
  const cvs = await html2canvas(canvas, {
    backgroundColor: null,
    scale: 2,
    useCORS: true,
    allowTaint: true,
    logging: false,
  });

  // 캡처 후 다시 UI 복구
  canvas.classList.remove('exporting');

  // 예쁜 카드 배경 합성
  const outCanvas = document.createElement('canvas');
  outCanvas.width  = cvs.width + 60;
  outCanvas.height = cvs.height + 100;
  const ctx = outCanvas.getContext('2d');
  
  // 그라디언트 배경
  const grad = ctx.createLinearGradient(0, 0, outCanvas.width, outCanvas.height);
  grad.addColorStop(0, '#fff5fb');
  grad.addColorStop(0.5, '#f4eeff');
  grad.addColorStop(1, '#eef6ff');
  ctx.fillStyle = grad;
  ctx.roundRect(0, 0, outCanvas.width, outCanvas.height, 24);
  ctx.fill();
  
  // 테두리
  ctx.strokeStyle = '#ffd6e7'; ctx.lineWidth = 4;
  ctx.roundRect(2, 2, outCanvas.width - 4, outCanvas.height - 4, 22);
  ctx.stroke();
  
  // 펜 이미지 (가운데 정렬)
  ctx.drawImage(cvs, 30, 30);
  
  // 하단 텍스트 추가
  ctx.fillStyle = '#9b72b0'; 
  ctx.font = 'bold 26px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✨ 나만의 비즈펜 ✨', outCanvas.width / 2, outCanvas.height - 35);

  return outCanvas;
}

// ── 다운로드 ─────────────────────────────────────
async function downloadPen() {
  const btn = document.getElementById('btnDownload');
  try {
    btn.innerHTML = '⏳ 저장 중...';
    btn.disabled  = true;
    
    const outCanvas = await generateShareCanvas();
    const link = document.createElement('a');
    link.download = `my-bead-pen-${state.theme}-${Date.now()}.png`;
    link.href = outCanvas.toDataURL('image/png');
    link.click();

  } catch (err) {
    alert('다운로드 중 오류가 발생했어요 😢\n' + err.message);
  } finally {
    btn.innerHTML = '<span>⬇️</span> DOWNLOAD AS IMAGE';
    btn.disabled  = false;
  }
}

// ── 공유 ─────────────────────────────────────────
async function sharePen() {
  const btn = document.getElementById('btnShare');
  try {
    btn.innerHTML = '⏳ 준비 중...';
    btn.disabled  = true;

    const outCanvas = await generateShareCanvas();
    const blob = await new Promise(res => outCanvas.toBlob(res, 'image/png'));
    const file = new File([blob], `my-bead-pen-${state.theme}.png`, { type: 'image/png' });
    
    // 센스있는 공유 메시지 구성
    const themeNames = { rabbit: '토끼', dessert: '디저트', summer: '여름', nature: '자연' };
    const shareTitle = `✨ 나만의 ${themeNames[state.theme]} 비즈펜 ✨`;
    const shareText = `귀여운 파츠들을 조합해서 세상에 하나뿐인 나만의 '${themeNames[state.theme]} 비즈펜'을 만들었어요! 💖\n지금 바로 비즈펜 스튜디오에서 나만의 볼펜을 꾸며보세요! 🖊️🎀\n#비즈펜 #다꾸 #볼펜꾸미기 #힐링게임`;
    const shareUrl = 'https://cute-pen-decorator-kqxr.vercel.app/';

    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ 
        title: shareTitle, 
        text: shareText, 
        url: shareUrl,
        files: [file] 
      });
    } else if (navigator.share) {
      // 파일 공유는 미지원하지만 텍스트 공유는 지원하는 모바일 환경
      await navigator.share({ 
        title: shareTitle, 
        text: shareText, 
        url: shareUrl
      });
    } else {
      // Web Share API 미지원 브라우저 (데스크톱 등) 처리
      const url  = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = file.name; 
      link.href = url; 
      link.click();
      URL.revokeObjectURL(url);
      alert('이 브라우저는 디바이스 공유 기능을 지원하지 않아요.\n대신 꾸민 이미지를 다운로드했어요! 📥');
    }
  } catch (err) {
    if (err.name !== 'AbortError') alert('공유 중 오류가 발생했어요 😢\n' + err.message);
  } finally {
    btn.innerHTML = '<span>📤</span> SHARE MY PEN';
    btn.disabled  = false;
  }
}

// ── 초기화 ───────────────────────────────────────
createParticles();
