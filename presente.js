/* ==========================================================================
   CÁPSULA DE CARTAS INTERATIVA — MAYARA · 35
   ========================================================================== */

/**
 * CONFIGURAÇÃO CENTRAL DO PRESENTE
 * -> Para personalizar o bônus final (desbloqueado quando ela abrir 100% das cartas):
 *    1. Coloque a nova foto da Mayara na pasta /assets/ (ex.: /assets/bonus-mayara.jpg)
 *    2. Atualize `photoUrl`, `photoCaption`, `paragraphs` e `signature` abaixo.
 */
const GIFT_CONFIG = {
  googleScriptUrl:
    'https://script.google.com/macros/s/AKfycbz412l8Dva4NLb4bbpfUG9GH5gKZEjzDr3a66zlQSUgCqmZ3MyYhJdbMXulaG0Io9Ka/exec',
  storageKey: 'mayara35_gift_state_v2',
  wallaceWhatsApp: '5511958464615',

  bonus: {
    title: 'Você abriu todo o carinho dos seus 35 anos',
    badge: 'Presente Especial · Wallace',
    photoUrl: '/assets/mayara-brinde.jpg',
    photoAlt: 'Mayara brindando aos seus 35 anos',
    photoCaption: 'Um brinde a você, meu amor',
    paragraphs: [
      'Um brinde a você, meu amor. Parabéns pelo seu aniversário. Que Deus derrame bênçãos na sua vida. Te amo demais — e preparei um presente só para você:'
    ],
    voucher: {
      kicker: 'Vale-Presente Exclusivo',
      title: 'Massagem Corporal Completa',
      subtitle: 'Feita com todo carinho por mim, no dia e horário que você escolher.',
      to: 'Mayara',
      from: 'Wallace Oppikofer',
      validity: 'Para sempre',
      whatsappText:
        'Oi amor! Abri todas as cartas dos meus 35 anos e raspei meu presente: quero agendar minha massagem corporal completa feita por você!'
    }
  }
};

const FALLBACK_MESSAGES = [
  {
    name: 'Wallace Oppikofer',
    message:
      'Mayara, cada pessoa que passou por essa página deixou um pedacinho do amor que sente por você. Feliz 35 anos, meu amor!',
    date: '23/12'
  }
];

/* ==================== ESTADO DA APLICAÇÃO ==================== */
let messages = [];
let readSet = new Set();
let lovedSet = new Set();
let bonusCelebrated = false;
let voucherRevealed = false;
let scratchInitialized = false;

let isLoading = true;
let activeFilter = 'all'; // 'all' | 'unread' | 'loved'
let searchQuery = '';
let allExpanded = false;
let isPrintMode = false;
let expandedBeforePrint = false;

let activeModalIndex = 0;
let lastFocusedBeforeModal = null;
let isEnvelopeAnimating = false;

// Estado do Modo Cinema
let cinemaOpen = false;
let cinemaIndex = 0;
let cinemaPaused = false;
let cinemaRafId = null;
let cinemaElapsed = 0;
let cinemaDuration = 8000;
let cinemaLastFrameTs = 0;

// Estado do Canvas de Sparkles (fila única, sem flicker)
let sparkleParticles = [];
let sparkleRafId = null;

// Controle de música
let musicController = { start: () => {}, isPlaying: () => false };

/* ==================== UTILITÁRIOS ==================== */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = String(str ?? '');
  return div.innerHTML;
}

function hashString(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function normalizeMessages(rawList) {
  const seen = new Map();
  return rawList
    .filter((item) => item && String(item.message || '').trim() !== '')
    .map((item) => {
      const name = String(item.name || 'Alguém especial').trim();
      const message = String(item.message || '').trim();
      const date = item.date || '23/12';
      const baseKey = hashString(`${name.toLowerCase()}::${message.toLowerCase()}`);
      const count = seen.get(baseKey) || 0;
      seen.set(baseKey, count + 1);
      const id = count === 0 ? baseKey : `${baseKey}_${count}`;
      return { id, name, message, date };
    });
}

function formatDate(raw) {
  if (!raw) return '23/12';
  const str = String(raw).trim();
  if (/^\d{2}\/\d{2}$/.test(str) || str === 'Anfitrião' || str === 'Agora') return str;
  const cleaned = str.replace(/\s*\(.*\)$/, '');
  const parsed = new Date(cleaned);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  }
  return str.slice(0, 12);
}

function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '♥';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function showToast(text, duration = 3400) {
  const toast = document.getElementById('giftToast');
  if (!toast) return;
  toast.textContent = text;
  toast.classList.add('is-visible');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.classList.remove('is-visible');
  }, duration);
}

/* ==================== PERSISTÊNCIA (LOCALSTORAGE) ==================== */
function loadSavedState() {
  try {
    const raw = localStorage.getItem(GIFT_CONFIG.storageKey);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.readIds)) readSet = new Set(parsed.readIds);
    if (Array.isArray(parsed.lovedIds)) lovedSet = new Set(parsed.lovedIds);
    bonusCelebrated = Boolean(parsed.bonusCelebrated);
    voucherRevealed = Boolean(parsed.voucherRevealed);
  } catch {
    // Ignora falha de storage (navegação privada restrita)
  }
}

function saveState() {
  try {
    localStorage.setItem(
      GIFT_CONFIG.storageKey,
      JSON.stringify({
        readIds: Array.from(readSet),
        lovedIds: Array.from(lovedSet),
        bonusCelebrated,
        voucherRevealed
      })
    );
  } catch {
    // Ignora quota/privacidade
  }
}

function getReadCount() {
  return messages.reduce((acc, m) => acc + (readSet.has(m.id) ? 1 : 0), 0);
}

function getLovedCount() {
  return messages.reduce((acc, m) => acc + (lovedSet.has(m.id) ? 1 : 0), 0);
}

function isAllRead() {
  return messages.length > 0 && getReadCount() === messages.length;
}

/* ==================== BRILHOS EM CHAMPANHE & TERRACOTA (HIDPI, SEM FLICKER) ==================== */
function launchSparkles(count = 60, originY = 0.5, originX = 0.5) {
  const canvas = document.getElementById('sparkleCanvas');
  if (!canvas || prefersReducedMotion()) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;

  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const colors = ['#C7A97B', '#B97463', '#5D7565', '#F7F4EE', '#E4C89B'];
  for (let i = 0; i < count; i += 1) {
    sparkleParticles.push({
      x: w * originX + (Math.random() - 0.5) * Math.min(w * 0.45, 260),
      y: h * originY + (Math.random() - 0.5) * 40,
      vx: (Math.random() - 0.5) * 8.5,
      vy: -Math.random() * 7.5 - 2.2,
      size: Math.random() * 3.8 + 1.8,
      alpha: 1,
      decay: 0.011 + Math.random() * 0.008,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }

  if (sparkleRafId) return;

  function draw() {
    ctx.clearRect(0, 0, w, h);
    const next = [];
    for (let i = 0; i < sparkleParticles.length; i += 1) {
      const p = sparkleParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.15;
      p.alpha -= p.decay;
      if (p.alpha > 0.02) {
        next.push(p);
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    sparkleParticles = next;

    if (sparkleParticles.length > 0) {
      sparkleRafId = requestAnimationFrame(draw);
    } else {
      sparkleRafId = null;
      ctx.clearRect(0, 0, w, h);
    }
  }

  sparkleRafId = requestAnimationFrame(draw);
}

/* ==================== MÚSICA (VIVA LA VIDA) ==================== */
function setupMusic() {
  const audio = document.getElementById('bgAudio');
  const pill = document.getElementById('musicPill');
  const label = document.getElementById('musicLabel');
  if (!audio || !pill || !label) return { start: () => {}, isPlaying: () => false };

  let fadeTimer = null;
  let playingState = false;
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);

  function setUI(playing, loading = false) {
    playingState = playing;
    pill.classList.toggle('is-playing', playing);
    pill.setAttribute('aria-pressed', String(playing));
    if (loading) label.textContent = 'Carregando...';
    else label.textContent = playing ? 'Viva la Vida' : 'Tocar música';
  }

  audio.addEventListener('waiting', () => {
    if (!audio.paused) setUI(true, true);
  });

  audio.addEventListener('playing', () => {
    setUI(true, false);
  });

  function startFadeIn() {
    clearInterval(fadeTimer);
    pill.hidden = false;
    setUI(false, true);

    if (!isIOS) {
      try {
        audio.volume = 0;
      } catch {
        // Alguns browsers restringem volume
      }
    }

    const playPromise = audio.play();
    if (!playPromise) return;
    playPromise
      .then(() => {
        setUI(true, false);
        if (!isIOS) {
          let vol = 0;
          fadeTimer = setInterval(() => {
            vol = Math.min(0.45, vol + 0.03);
            try {
              audio.volume = vol;
            } catch {
              clearInterval(fadeTimer);
            }
            if (vol >= 0.45) clearInterval(fadeTimer);
          }, 90);
        }
      })
      .catch(() => {
        setUI(false, false);
      });
  }

  pill.addEventListener('click', () => {
    if (audio.paused) {
      startFadeIn();
    } else {
      clearInterval(fadeTimer);
      audio.pause();
      setUI(false, false);
    }
  });

  return {
    start: startFadeIn,
    isPlaying: () => playingState && !audio.paused
  };
}

/* ==================== SURPRESA FINAL (100% DAS CARTAS) ==================== */
function hydrateBonusContent() {
  const { bonus } = GIFT_CONFIG;
  const { voucher } = bonus;
  const titleEl = document.getElementById('bonusTitle');
  const badgeEl = document.getElementById('bonusBadge');
  const photoEl = document.getElementById('bonusPhotoImg');
  const captionEl = document.getElementById('bonusPhotoCaption');
  const paragraphsEl = document.getElementById('bonusParagraphs');
  const kickerEl = document.getElementById('voucherKicker');
  const vTitleEl = document.getElementById('voucherTitle');
  const vSubEl = document.getElementById('voucherSubtitle');
  const waBtn = document.getElementById('redeemWhatsappBtn');

  if (titleEl) titleEl.textContent = bonus.title;
  if (badgeEl) badgeEl.textContent = bonus.badge;
  if (photoEl) {
    photoEl.src = bonus.photoUrl;
    photoEl.alt = bonus.photoAlt;
  }
  if (captionEl) captionEl.textContent = bonus.photoCaption;
  if (paragraphsEl) {
    paragraphsEl.innerHTML = bonus.paragraphs
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join('');
  }
  if (kickerEl) kickerEl.textContent = voucher.kicker;
  if (vTitleEl) vTitleEl.textContent = voucher.title;
  if (vSubEl) vSubEl.textContent = voucher.subtitle;
  if (waBtn) {
    waBtn.href = `https://wa.me/${GIFT_CONFIG.wallaceWhatsApp}?text=${encodeURIComponent(voucher.whatsappText)}`;
  }
}

/* ==================== RASPADINHA DO VALE-PRESENTE ==================== */
function paintScratchFoil(canvas) {
  const card = document.getElementById('voucherCard');
  if (!canvas || !card) return false;
  const rect = card.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return false;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'source-over';

  const w = rect.width;
  const h = rect.height;

  // Película dourada champanhe escovada
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#DEC396');
  grad.addColorStop(0.35, '#C7A97B');
  grad.addColorStop(0.68, '#B69362');
  grad.addColorStop(1, '#DFC69D');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Reflexos metálicos diagonais sutis
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.16)';
  ctx.lineWidth = 1;
  for (let x = -h; x < w + h; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h * 0.55, h);
    ctx.stroke();
  }
  ctx.restore();

  // Moldura interna delicada
  ctx.strokeStyle = 'rgba(38, 59, 48, 0.25)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([5, 5]);
  drawRoundedRect(ctx, 12, 12, w - 24, h - 24, 14);
  ctx.stroke();
  ctx.setLineDash([]);

  // Texto convite para raspar
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(38, 59, 48, 0.72)';
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('✦  PRESENTE DO WALLACE  ✦', w / 2, h * 0.3);

  ctx.fillStyle = '#263B30';
  ctx.font = 'italic 600 30px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Raspe aqui', w / 2, h * 0.51);

  ctx.fillStyle = 'rgba(38, 59, 48, 0.8)';
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('passe o dedo para revelar sua surpresa', w / 2, h * 0.7);

  return true;
}

function revealVoucher(celebrate = true) {
  const canvas = document.getElementById('scratchCanvas');
  const helper = document.getElementById('scratchHelper');
  const actions = document.getElementById('voucherActions');

  const firstTime = !voucherRevealed;
  voucherRevealed = true;
  if (firstTime) saveState();

  if (canvas) canvas.classList.add('is-revealed');
  if (helper) helper.hidden = true;
  if (actions) actions.hidden = false;

  if (celebrate && firstTime) {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate([20, 45, 25]);
    }
    const card = document.getElementById('voucherCard');
    let oy = 0.5;
    let ox = 0.5;
    if (card) {
      const r = card.getBoundingClientRect();
      ox = Math.max(0.15, Math.min(0.85, (r.left + r.width / 2) / Math.max(window.innerWidth, 1)));
      oy = Math.max(0.2, Math.min(0.8, (r.top + r.height / 2) / Math.max(window.innerHeight, 1)));
    }
    launchSparkles(85, oy, ox);
    showToast('✨ Presente revelado! Aproveite muito, meu amor!', 4500);
  }
}

function initScratchCard() {
  const canvas = document.getElementById('scratchCanvas');
  const helper = document.getElementById('scratchHelper');
  const actions = document.getElementById('voucherActions');
  if (!canvas) return;

  if (voucherRevealed) {
    canvas.classList.add('is-revealed');
    if (helper) helper.hidden = true;
    if (actions) actions.hidden = false;
    return;
  }

  if (helper) helper.hidden = false;
  if (actions) actions.hidden = true;
  canvas.classList.remove('is-revealed');

  if (!paintScratchFoil(canvas)) return;
  if (scratchInitialized) return;
  scratchInitialized = true;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let isDrawing = false;
  let hasScratched = false;
  let lastPos = null;
  let lastCheckTs = 0;

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (!voucherRevealed && !hasScratched) paintScratchFoil(canvas);
    });
  }

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  function scratchLine(from, to) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 48;

    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(to.x, to.y, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  function checkProgress() {
    if (voucherRevealed) return;
    const now = performance.now();
    if (now - lastCheckTs < 120) return;
    lastCheckTs = now;

    try {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let transparent = 0;
      let total = 0;
      for (let i = 3; i < data.length; i += 32) {
        total += 1;
        if (data[i] < 60) transparent += 1;
      }
      if (total > 0 && transparent / total >= 0.42) {
        revealVoucher(true);
      }
    } catch {
      // Fallback caso o browser restrinja getImageData
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (voucherRevealed) return;
    isDrawing = true;
    hasScratched = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const pos = getPos(e);
    lastPos = pos;
    scratchLine(pos, pos);
    checkProgress();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!isDrawing || voucherRevealed) return;
    const pos = getPos(e);
    scratchLine(lastPos || pos, pos);
    lastPos = pos;
    checkProgress();
  });

  function endScratch() {
    if (!isDrawing) return;
    isDrawing = false;
    lastPos = null;
    checkProgress();
  }

  canvas.addEventListener('pointerup', endScratch);
  canvas.addEventListener('pointercancel', endScratch);

  canvas.addEventListener(
    'touchmove',
    (e) => {
      if (isDrawing && !voucherRevealed) e.preventDefault();
    },
    { passive: false }
  );

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (voucherRevealed) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      paintScratchFoil(canvas);
    }, 180);
  });
}

async function saveVoucherAsImage() {
  const labelEl = document.getElementById('saveVoucherImgLabel');
  if (labelEl) labelEl.textContent = 'Gerando...';

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const { voucher } = GIFT_CONFIG.bonus;
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#F7F4EE';
    ctx.fillRect(0, 0, W, H);

    const x = 76;
    const y = 110;
    const w = W - 152;
    const h = H - 220;

    ctx.fillStyle = '#263B30';
    drawRoundedRect(ctx, x, y, w, h, 46);
    ctx.fill();

    const g1 = ctx.createRadialGradient(260, 260, 40, 260, 260, 560);
    g1.addColorStop(0, 'rgba(199, 169, 123, 0.25)');
    g1.addColorStop(1, 'rgba(199, 169, 123, 0)');
    ctx.fillStyle = g1;
    drawRoundedRect(ctx, x, y, w, h, 46);
    ctx.fill();

    ctx.strokeStyle = 'rgba(199, 169, 123, 0.8)';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, x, y, w, h, 46);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(199, 169, 123, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    drawRoundedRect(ctx, x + 28, y + 28, w - 56, h - 56, 32);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#C7A97B';
    ctx.font = 'italic 500 54px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('M · 35', W / 2, y + 145);

    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(voucher.kicker.toUpperCase(), W / 2, y + 235);

    ctx.fillStyle = '#F7F4EE';
    ctx.font = '500 84px "Cormorant Garamond", Georgia, serif';
    const titleLines = wrapCanvasText(ctx, voucher.title, w - 160);
    let ty = y + 380;
    titleLines.forEach((line) => {
      ctx.fillText(line, W / 2, ty);
      ty += 98;
    });

    ctx.fillStyle = 'rgba(247, 244, 238, 0.86)';
    ctx.font = 'italic 400 42px "Cormorant Garamond", Georgia, serif';
    const subLines = wrapCanvasText(ctx, voucher.subtitle, w - 190);
    let sy = ty + 48;
    subLines.forEach((line) => {
      ctx.fillText(line, W / 2, sy);
      sy += 58;
    });

    const divY = y + h - 270;
    ctx.strokeStyle = 'rgba(199, 169, 123, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 90, divY);
    ctx.lineTo(x + w - 90, divY);
    ctx.stroke();

    ctx.fillStyle = '#C7A97B';
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`PARA: ${voucher.to.toUpperCase()}   ·   VALIDADE: ${voucher.validity.toUpperCase()}`, W / 2, divY + 82);

    ctx.fillStyle = '#F7F4EE';
    ctx.font = 'italic 500 42px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(`Com todo meu amor, ${voucher.from}`, W / 2, divY + 160);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Falha ao gerar vale');

    const filename = 'vale-presente-mayara-35.png';
    const file = new File([blob], filename, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'Vale-Presente · Mayara 35'
        });
        showToast('Vale-presente pronto para guardar!');
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('Vale-presente salvo no aparelho!');
  } catch {
    showToast('Não foi possível gerar a imagem agora.');
  } finally {
    if (labelEl) labelEl.textContent = 'Salvar vale-presente';
  }
}

function updateBonusSection(triggerCelebration = false) {
  const section = document.getElementById('bonusSection');
  const lockedCard = document.getElementById('bonusLockedCard');
  const unlockedCard = document.getElementById('bonusUnlockedCard');
  const remainingText = document.getElementById('bonusRemainingText');
  const miniFill = document.getElementById('bonusMiniFill');
  const statsEl = document.getElementById('bonusStats');

  if (!section || isLoading || messages.length === 0) {
    if (section) section.hidden = true;
    return;
  }

  section.hidden = false;
  const total = messages.length;
  const opened = getReadCount();
  const loved = getLovedCount();
  const remaining = Math.max(0, total - opened);
  const pct = Math.round((opened / total) * 100);

  if (miniFill) miniFill.style.width = `${pct}%`;

  if (remaining === 0) {
    lockedCard.hidden = true;
    unlockedCard.hidden = false;
    requestAnimationFrame(() => initScratchCard());

    const lovedText =
      loved > 0
        ? ` · ${loved} ${loved === 1 ? 'carta guardada' : 'cartas guardadas'} no coração ♥`
        : '';
    if (statsEl) {
      statsEl.textContent = `${total} ${total === 1 ? 'carta aberta' : 'cartas abertas'}${lovedText}`;
    }

    if (triggerCelebration && !bonusCelebrated) {
      bonusCelebrated = true;
      saveState();
      launchSparkles(95, 0.35, 0.5);
      setTimeout(() => launchSparkles(60, 0.45, 0.25), 260);
      setTimeout(() => launchSparkles(60, 0.45, 0.75), 420);
      showToast('✨ Todas as cartas abertas! Sua surpresa final foi desbloqueada abaixo!', 5000);
    }
  } else {
    lockedCard.hidden = false;
    unlockedCard.hidden = true;
    if (remainingText) {
      remainingText.textContent =
        remaining === 1
          ? 'Falta apenas 1 carta para desbloquear um presente especial do Wallace.'
          : `Faltam ${remaining} cartas para desbloquear um presente especial do Wallace.`;
    }
  }
}

function scrollToBonusSection() {
  const section = document.getElementById('bonusSection');
  if (!section) return;
  section.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
}

/* ==================== PROGRESSO, FILTROS & GRADE ==================== */
function updateProgressAndCounts() {
  const fill = document.getElementById('progressFill');
  const track = document.getElementById('progressTrack');
  const label = document.getElementById('progressLabel');
  const title = document.getElementById('envelopesTitle');
  const filterBar = document.getElementById('filterBar');
  const searchWrap = document.getElementById('searchWrap');

  const total = messages.length;
  const opened = getReadCount();
  const unread = Math.max(0, total - opened);
  const loved = getLovedCount();
  const pct = total > 0 ? Math.round((opened / total) * 100) : 0;

  if (fill) fill.style.width = `${pct}%`;
  if (track) track.setAttribute('aria-valuenow', String(pct));

  if (isLoading) {
    if (label) label.textContent = 'Buscando suas cartas...';
  } else if (total === 0) {
    if (label) label.textContent = 'Nenhuma carta ainda';
  } else if (opened === total) {
    if (label) label.textContent = `Todas as ${total} cartas abertas ✦`;
    if (title) title.textContent = 'Todas as cartas foram descobertas';
  } else {
    if (label) label.textContent = `${opened} de ${total} abertas`;
    if (title) {
      title.textContent = allExpanded
        ? 'Todas as suas cartas abertas'
        : 'Toque em cada envelope para abrir';
    }
  }

  const countAll = document.getElementById('countAll');
  const countUnread = document.getElementById('countUnread');
  const countLoved = document.getElementById('countLoved');
  if (countAll) countAll.textContent = String(total);
  if (countUnread) countUnread.textContent = String(unread);
  if (countLoved) countLoved.textContent = String(loved);

  if (filterBar) filterBar.hidden = isLoading || total <= 1;
  if (searchWrap) searchWrap.hidden = total < 8;

  const cinemaBtn = document.getElementById('cinemaModeBtn');
  const surpriseBtn = document.getElementById('surpriseLetterBtn');
  const expandBtn = document.getElementById('toggleExpandBtn');
  const expandLabel = document.getElementById('toggleExpandLabel');

  const disabled = isLoading || total === 0;
  if (cinemaBtn) cinemaBtn.disabled = disabled;
  if (surpriseBtn) surpriseBtn.disabled = disabled;
  if (expandBtn) {
    expandBtn.disabled = disabled;
    expandBtn.setAttribute('aria-pressed', String(allExpanded));
  }
  if (expandLabel) {
    expandLabel.textContent = allExpanded ? 'Ver envelopes' : 'Ler todas abertas';
  }

  // Atualiza chips ativos
  document.querySelectorAll('.filter-chip').forEach((chip) => {
    const active = chip.dataset.filter === activeFilter;
    chip.classList.toggle('is-active', active);
    chip.setAttribute('aria-selected', String(active));
  });
}

function getFilteredEntries() {
  const query = searchQuery.trim().toLowerCase();
  return messages
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => {
      if (activeFilter === 'unread' && readSet.has(item.id)) return false;
      if (activeFilter === 'loved' && !lovedSet.has(item.id)) return false;
      if (query) {
        const hay = `${item.name} ${item.message}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
}

function renderEnvelopes() {
  const grid = document.getElementById('envelopesGrid');
  if (!grid) return;

  updateProgressAndCounts();
  updateBonusSection(false);

  if (isLoading) {
    grid.innerHTML = Array.from({ length: 6 })
      .map(() => '<div class="envelope-skeleton" aria-hidden="true"></div>')
      .join('');
    return;
  }

  const entries = getFilteredEntries();

  if (entries.length === 0) {
    let emptyText = 'Nenhuma carta encontrada com esse filtro.';
    if (activeFilter === 'unread') emptyText = 'Você já abriu todas as cartas! ✨';
    if (activeFilter === 'loved') emptyText = 'Você ainda não marcou nenhuma carta com ♥ Amei.';
    grid.innerHTML = `
      <div class="envelopes-empty">
        <p>${escapeHtml(emptyText)}</p>
        <button type="button" class="tool-btn" id="resetFiltersBtn">Ver todas as cartas</button>
      </div>
    `;
    document.getElementById('resetFiltersBtn')?.addEventListener('click', () => {
      activeFilter = 'all';
      searchQuery = '';
      const input = document.getElementById('letterSearchInput');
      if (input) input.value = '';
      renderEnvelopes();
    });
    return;
  }

  grid.innerHTML = entries
    .map(({ item, idx }) => {
      const isRead = readSet.has(item.id);
      const isLoved = lovedSet.has(item.id);

      if (allExpanded || isPrintMode) {
        return `
          <article class="envelope-card is-expanded is-read ${isLoved ? 'is-loved' : ''}">
            <p class="env-expanded-msg">“${escapeHtml(item.message)}”</p>
            <div class="env-expanded-footer">
              <div>
                <span class="letter-from-label">Com carinho</span>
                <strong class="letter-from-name">${escapeHtml(item.name)}</strong>
              </div>
              <div class="env-expanded-meta">
                ${isLoved ? '<span class="env-loved-badge">♥ Guardada no coração</span>' : ''}
                <span class="letter-date">${escapeHtml(formatDate(item.date))}</span>
              </div>
            </div>
          </article>
        `;
      }

      const statusText = isLoved
        ? '♥ Guardada no coração'
        : isRead
          ? 'Carta lida · reler'
          : 'Toque para abrir';

      return `
        <button
          type="button"
          class="envelope-card ${isRead ? 'is-read' : ''} ${isLoved ? 'is-loved' : ''}"
          data-idx="${idx}"
          aria-label="Abrir carta de ${escapeHtml(item.name)}${isRead ? ' (já lida)' : ' (fechada)'}"
        >
          <span class="env-flap" aria-hidden="true"></span>
          <span class="env-paper-peek" aria-hidden="true"></span>
          <span class="env-wax-dot" aria-hidden="true">${isLoved ? '♥' : isRead ? '✓' : escapeHtml(getInitials(item.name))}</span>
          <strong class="env-sender">${escapeHtml(item.name)}</strong>
          <span class="env-status">${statusText}</span>
        </button>
      `;
    })
    .join('');

  if (!allExpanded && !isPrintMode) {
    grid.querySelectorAll('.envelope-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        handleEnvelopeClick(btn, idx);
      });
    });
  }
}

/* ==================== ABERTURA FÍSICA 3D DO ENVELOPE ==================== */
function handleEnvelopeClick(cardEl, idx) {
  if (isEnvelopeAnimating) return;
  const item = messages[idx];
  if (!item) return;

  const alreadyRead = readSet.has(item.id);
  if (alreadyRead || prefersReducedMotion()) {
    openLetterModal(idx, false);
    return;
  }

  isEnvelopeAnimating = true;
  cardEl.classList.add('is-opening');

  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate(15);
  }

  const rect = cardEl.getBoundingClientRect();
  const originX = (rect.left + rect.width / 2) / Math.max(window.innerWidth, 1);
  const originY = (rect.top + rect.height * 0.35) / Math.max(window.innerHeight, 1);
  launchSparkles(22, originY, originX);

  setTimeout(() => {
    isEnvelopeAnimating = false;
    openLetterModal(idx, false);
  }, 400);
}

/* ==================== MODAL INTERATIVO DE CARTA ==================== */
function updateHeartUI(item) {
  const heartBtn = document.getElementById('heartBtn');
  const heartText = document.getElementById('heartText');
  const loved = item ? lovedSet.has(item.id) : false;
  if (heartBtn) {
    heartBtn.classList.toggle('is-loved', loved);
    heartBtn.setAttribute('aria-pressed', String(loved));
  }
  if (heartText) heartText.textContent = loved ? 'Guardada' : 'Amei';
}

function updateModalNavButtons() {
  const prevBtn = document.getElementById('prevModalBtn');
  const nextBtn = document.getElementById('nextModalBtn');
  const swipeHint = document.getElementById('swipeHint');

  const multiple = messages.length > 1;
  if (prevBtn) prevBtn.hidden = !multiple;
  if (nextBtn) nextBtn.hidden = !multiple;
  if (swipeHint) swipeHint.hidden = !multiple;

  if (!multiple || !nextBtn) return;

  if (isAllRead() && activeModalIndex === messages.length - 1) {
    nextBtn.textContent = 'Ver surpresa final ✦';
    nextBtn.dataset.action = 'bonus';
  } else {
    nextBtn.textContent = 'Próxima carta →';
    nextBtn.dataset.action = 'next';
  }
}

function openLetterModal(idx, isSwitch = false) {
  if (idx < 0 || idx >= messages.length) return;
  const wasAllReadBefore = isAllRead();

  activeModalIndex = idx;
  const item = messages[idx];
  const newlyRead = !readSet.has(item.id);
  readSet.add(item.id);
  if (newlyRead) saveState();

  const modal = document.getElementById('letterModal');
  const sheet = document.getElementById('letterSheet');
  const authorEl = document.getElementById('modalAuthor');
  const msgEl = document.getElementById('modalMessage');
  const dateEl = document.getElementById('modalDate');
  const counterEl = document.getElementById('modalCounter');

  if (!isSwitch && modal?.hidden) {
    lastFocusedBeforeModal = document.activeElement;
  }

  if (authorEl) authorEl.textContent = item.name;
  if (msgEl) {
    msgEl.textContent = item.message;
    msgEl.classList.toggle('is-short', item.message.length < 110);
    msgEl.classList.toggle('is-long', item.message.length > 340);
  }
  if (dateEl) dateEl.textContent = formatDate(item.date);
  if (counterEl) counterEl.textContent = `Carta ${idx + 1} de ${messages.length}`;

  updateHeartUI(item);
  updateModalNavButtons();

  if (modal) modal.hidden = false;
  document.body.classList.add('modal-open');

  if (sheet) {
    sheet.scrollTop = 0;
    if (isSwitch) {
      sheet.classList.remove('is-switching');
      void sheet.offsetWidth; // força reinício da transição suave
      sheet.classList.add('is-switching');
    }
    if (!isSwitch) {
      sheet.focus({ preventScroll: true });
    }
  }

  renderEnvelopes();

  if (!wasAllReadBefore && isAllRead()) {
    updateBonusSection(true);
    updateModalNavButtons();
  }
}

function closeLetterModal() {
  const modal = document.getElementById('letterModal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  if (!cinemaOpen) {
    document.body.classList.remove('modal-open');
  }
  if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
    lastFocusedBeforeModal.focus({ preventScroll: true });
  }
  lastFocusedBeforeModal = null;
}

function navigateModal(delta) {
  if (messages.length <= 1) return;
  const nextIdx = (activeModalIndex + delta + messages.length) % messages.length;
  openLetterModal(nextIdx, true);
}

/* ==================== SWIPE HORIZONTAL NO MODAL ==================== */
function setupModalSwipe() {
  const sheet = document.getElementById('letterSheet');
  if (!sheet) return;

  let startX = 0;
  let startY = 0;
  let deltaX = 0;
  let tracking = false;
  let isHorizontal = false;

  sheet.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1 || messages.length <= 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      deltaX = 0;
      tracking = true;
      isHorizontal = false;
      sheet.style.transition = 'none';
    },
    { passive: true }
  );

  sheet.addEventListener(
    'touchmove',
    (e) => {
      if (!tracking) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (!isHorizontal && Math.abs(dx) > 12) {
        if (Math.abs(dx) > Math.abs(dy) * 1.2) {
          isHorizontal = true;
        } else {
          tracking = false;
          sheet.style.transition = '';
          sheet.style.transform = '';
          return;
        }
      }

      if (isHorizontal) {
        deltaX = dx;
        const damped = Math.max(-110, Math.min(110, dx * 0.45));
        sheet.style.transform = `translateX(${damped}px)`;
      }
    },
    { passive: true }
  );

  function finishSwipe() {
    if (!tracking) return;
    tracking = false;
    sheet.style.transition = 'transform 0.25s ease';
    sheet.style.transform = '';
    if (isHorizontal && Math.abs(deltaX) > 55) {
      navigateModal(deltaX < 0 ? 1 : -1);
    }
    setTimeout(() => {
      sheet.style.transition = '';
    }, 260);
  }

  sheet.addEventListener('touchend', finishSwipe, { passive: true });
  sheet.addEventListener('touchcancel', finishSwipe, { passive: true });
}

/* ==================== GERADOR DE CARD STORY (PNG 1080×1920 VIA CANVAS) ==================== */
function wrapCanvasText(ctx, text, maxWidth) {
  const paragraphs = String(text).split(/\n/);
  const lines = [];

  paragraphs.forEach((para, pIdx) => {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      return;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const test = `${current} ${words[i]}`;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
    if (pIdx < paragraphs.length - 1) lines.push('');
  });

  return lines;
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

async function saveLetterAsImage(item) {
  if (!item) return;
  const labelEl = document.getElementById('saveCardImgLabel');
  if (labelEl) labelEl.textContent = 'Gerando...';

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const W = 1080;
    const H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Fundo verde profundo com auras sutis
    ctx.fillStyle = '#263B30';
    ctx.fillRect(0, 0, W, H);

    const glowTop = ctx.createRadialGradient(220, 260, 40, 220, 260, 620);
    glowTop.addColorStop(0, 'rgba(199, 169, 123, 0.24)');
    glowTop.addColorStop(1, 'rgba(199, 169, 123, 0)');
    ctx.fillStyle = glowTop;
    ctx.fillRect(0, 0, W, H);

    const glowBottom = ctx.createRadialGradient(880, 1620, 40, 880, 1620, 640);
    glowBottom.addColorStop(0, 'rgba(185, 116, 99, 0.22)');
    glowBottom.addColorStop(1, 'rgba(185, 116, 99, 0)');
    ctx.fillStyle = glowBottom;
    ctx.fillRect(0, 0, W, H);

    // Moldura externa fina
    ctx.strokeStyle = 'rgba(199, 169, 123, 0.42)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 56, 56, W - 112, H - 112, 40);
    ctx.stroke();

    // Cabeçalho M · 35
    ctx.textAlign = 'center';
    ctx.fillStyle = '#C7A97B';
    ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('CÁPSULA DE CARINHO', W / 2, 185);

    ctx.fillStyle = '#F7F4EE';
    ctx.font = 'italic 500 66px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Mayara · 35 Anos', W / 2, 268);

    // Cartão papel algodão central
    const cardX = 96;
    const cardY = 340;
    const cardW = W - 192;
    const cardH = 1320;

    ctx.fillStyle = '#FCFBF8';
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 42);
    ctx.fill();

    ctx.strokeStyle = 'rgba(199, 169, 123, 0.65)';
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 42);
    ctx.stroke();

    // Aspas decorativas
    ctx.fillStyle = '#C7A97B';
    ctx.font = '500 160px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('“', W / 2, cardY + 185);

    // Mensagem com ajuste dinâmico de fonte para caber perfeitamente
    const maxTextW = cardW - 140;
    const maxTextH = 780;
    let fontSize = item.message.length > 360 ? 40 : item.message.length > 200 ? 48 : 56;
    let lines = [];
    let lineHeight = fontSize * 1.46;

    while (fontSize >= 28) {
      ctx.font = `italic 500 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
      lines = wrapCanvasText(ctx, item.message, maxTextW);
      lineHeight = fontSize * 1.46;
      if (lines.length * lineHeight <= maxTextH) break;
      fontSize -= 3;
    }

    const totalTextH = lines.length * lineHeight;
    let textY = cardY + 230 + (maxTextH - totalTextH) / 2 + fontSize * 0.4;

    ctx.fillStyle = '#1C231F';
    ctx.font = `italic 500 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
    lines.forEach((line) => {
      ctx.fillText(line, W / 2, textY);
      textY += lineHeight;
    });

    // Linha divisória
    const dividerY = cardY + cardH - 220;
    ctx.strokeStyle = 'rgba(38, 59, 48, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cardX + 90, dividerY);
    ctx.lineTo(cardX + cardW - 90, dividerY);
    ctx.stroke();

    // Assinatura
    ctx.fillStyle = '#5D7565';
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('COM CARINHO', W / 2, dividerY + 68);

    ctx.fillStyle = '#263B30';
    ctx.font = '600 50px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(item.name, W / 2, dividerY + 132);

    // Rodapé
    ctx.fillStyle = 'rgba(247, 244, 238, 0.72)';
    ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${formatDate(item.date)}  ·  M · 35`, W / 2, H - 145);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Falha ao gerar imagem');

    const safeName = item.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .toLowerCase()
      .replace(/^-|-$/g, '') || 'carta';
    const filename = `mayara-35-${safeName}.png`;

    const file = new File([blob], filename, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: `Carta de ${item.name} · Mayara 35`
        });
        showToast('Carta pronta para compartilhar!');
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('Imagem da carta salva no aparelho!');
  } catch {
    showToast('Não foi possível gerar a imagem agora.');
  } finally {
    if (labelEl) labelEl.textContent = 'Salvar imagem';
  }
}

/* ==================== MODO CINEMA / HOMENAGEM (STORIES) ==================== */
function renderCinemaBars() {
  const wrap = document.getElementById('cinemaProgressBars');
  if (!wrap) return;
  wrap.innerHTML = messages
    .map(
      (_, i) => `
      <div class="cinema-bar ${i < cinemaIndex ? 'is-done' : ''}" data-bar="${i}">
        <div class="cinema-bar-fill" style="width: ${i < cinemaIndex ? '100%' : '0%'}"></div>
      </div>
    `
    )
    .join('');
}

function updateCinemaHeartUI(item) {
  const btn = document.getElementById('cinemaHeartBtn');
  const text = document.getElementById('cinemaHeartText');
  const loved = item ? lovedSet.has(item.id) : false;
  if (btn) {
    btn.classList.toggle('is-loved', loved);
    btn.setAttribute('aria-pressed', String(loved));
  }
  if (text) text.textContent = loved ? 'Guardada no coração' : 'Amei';
}

function stopCinemaTicker() {
  if (cinemaRafId) {
    cancelAnimationFrame(cinemaRafId);
    cinemaRafId = null;
  }
}

function showCinemaSlide(idx) {
  if (idx < 0) idx = 0;
  if (idx >= messages.length) {
    closeCinemaMode(true);
    return;
  }

  const wasAllReadBefore = isAllRead();
  cinemaIndex = idx;
  const item = messages[idx];
  const newlyRead = !readSet.has(item.id);
  readSet.add(item.id);
  if (newlyRead) saveState();

  const card = document.getElementById('cinemaCard');
  const stepEl = document.getElementById('cinemaStep');
  const dateEl = document.getElementById('cinemaDate');
  const msgEl = document.getElementById('cinemaMessage');
  const authorEl = document.getElementById('cinemaAuthor');

  if (stepEl) stepEl.textContent = `${idx + 1} / ${messages.length}`;
  if (dateEl) dateEl.textContent = `Carta ${idx + 1} · ${formatDate(item.date)}`;
  if (msgEl) {
    msgEl.textContent = item.message;
    msgEl.classList.toggle('is-long', item.message.length > 260);
  }
  if (authorEl) authorEl.textContent = item.name;
  updateCinemaHeartUI(item);

  if (card) {
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = '';
  }

  renderCinemaBars();
  renderEnvelopes();

  if (!wasAllReadBefore && isAllRead()) {
    updateBonusSection(true);
  }

  cinemaElapsed = 0;
  cinemaDuration = Math.min(13000, Math.max(6000, 4200 + item.message.length * 38));
  cinemaLastFrameTs = performance.now();
  startCinemaTicker();
}

function startCinemaTicker() {
  stopCinemaTicker();
  if (!cinemaOpen) return;

  function tick(now) {
    if (!cinemaOpen) return;
    if (!cinemaPaused) {
      cinemaElapsed += now - cinemaLastFrameTs;
      const ratio = Math.min(1, cinemaElapsed / cinemaDuration);
      const fill = document.querySelector(`.cinema-bar[data-bar="${cinemaIndex}"] .cinema-bar-fill`);
      if (fill) fill.style.width = `${(ratio * 100).toFixed(2)}%`;

      if (ratio >= 1) {
        showCinemaSlide(cinemaIndex + 1);
        return;
      }
    }
    cinemaLastFrameTs = now;
    cinemaRafId = requestAnimationFrame(tick);
  }

  cinemaLastFrameTs = performance.now();
  cinemaRafId = requestAnimationFrame(tick);
}

function setCinemaPaused(paused) {
  cinemaPaused = paused;
  const pauseBtn = document.getElementById('cinemaPauseBtn');
  if (pauseBtn) pauseBtn.textContent = paused ? 'Retomar' : 'Pausar';
  if (!paused) cinemaLastFrameTs = performance.now();
}

function openCinemaMode(startFromBeginning = false) {
  if (messages.length === 0) return;
  closeLetterModal();

  const modal = document.getElementById('cinemaModal');
  if (!modal) return;

  cinemaOpen = true;
  setCinemaPaused(false);
  modal.hidden = false;
  document.body.classList.add('modal-open');

  if (!musicController.isPlaying()) {
    musicController.start();
  }

  let startIdx = 0;
  if (!startFromBeginning) {
    const firstUnread = messages.findIndex((m) => !readSet.has(m.id));
    startIdx = firstUnread >= 0 ? firstUnread : 0;
  }
  showCinemaSlide(startIdx);
}

function closeCinemaMode(finishedAll = false) {
  const modal = document.getElementById('cinemaModal');
  if (!modal || !cinemaOpen) return;
  cinemaOpen = false;
  stopCinemaTicker();
  modal.hidden = true;
  document.body.classList.remove('modal-open');

  if (finishedAll && isAllRead()) {
    setTimeout(() => {
      scrollToBonusSection();
      launchSparkles(70, 0.35, 0.5);
    }, 220);
  }
}

function setupCinemaGestures() {
  const stage = document.getElementById('cinemaStage');
  if (!stage) return;

  let holdTimer = null;
  let held = false;
  let startX = 0;
  let startY = 0;

  stage.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      held = false;
      holdTimer = setTimeout(() => {
        held = true;
        if (!cinemaPaused) setCinemaPaused(true);
      }, 220);
    },
    { passive: true }
  );

  stage.addEventListener(
    'touchend',
    (e) => {
      clearTimeout(holdTimer);
      if (held) {
        setCinemaPaused(false);
        return;
      }
      const touch = e.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        showCinemaSlide(cinemaIndex + (dx < 0 ? 1 : -1));
      }
    },
    { passive: true }
  );

  stage.addEventListener(
    'touchcancel',
    () => {
      clearTimeout(holdTimer);
      if (held) setCinemaPaused(false);
    },
    { passive: true }
  );
}

/* ==================== CARREGAMENTO DAS CARTAS ==================== */
async function loadMessages() {
  isLoading = true;
  const syncNotice = document.getElementById('syncNotice');
  const gateCountText = document.getElementById('gateCountText');
  if (syncNotice) syncNotice.hidden = true;
  renderEnvelopes();

  let usedFallback = false;

  try {
    const res = await fetch(`${GIFT_CONFIG.googleScriptUrl}?action=mural`, {
      cache: 'no-store'
    });
    if (!res.ok) throw new Error('HTTP error');
    const data = await res.json();
    if (Array.isArray(data.messages) && data.messages.length > 0) {
      messages = normalizeMessages(data.messages);
    } else {
      messages = normalizeMessages(FALLBACK_MESSAGES);
    }
  } catch {
    usedFallback = true;
    messages = normalizeMessages(FALLBACK_MESSAGES);
  }

  isLoading = false;

  if (gateCountText) {
    const n = messages.length;
    gateCountText.textContent =
      n === 1
        ? '1 carta especial esperando por você'
        : `${n} cartas secretas esperando por você`;
  }

  if (syncNotice && usedFallback) {
    syncNotice.hidden = false;
  }

  renderEnvelopes();
}

/* ==================== MODO IMPRESSÃO / PDF SEGURO ==================== */
function enterPrintMode() {
  expandedBeforePrint = allExpanded;
  isPrintMode = true;
  const bar = document.getElementById('printReturnBar');
  if (bar) bar.hidden = false;
  renderEnvelopes();

  const cleanup = () => exitPrintMode();
  window.addEventListener('afterprint', cleanup, { once: true });

  setTimeout(() => {
    window.print();
  }, 140);
}

function exitPrintMode() {
  if (!isPrintMode) return;
  isPrintMode = false;
  allExpanded = expandedBeforePrint;
  const bar = document.getElementById('printReturnBar');
  if (bar) bar.hidden = true;
  renderEnvelopes();
}

/* ==================== INICIALIZAÇÃO ==================== */
document.addEventListener('DOMContentLoaded', () => {
  loadSavedState();
  hydrateBonusContent();
  musicController = setupMusic();
  setupModalSwipe();
  setupCinemaGestures();

  const gate = document.getElementById('giftGate');
  const main = document.getElementById('giftMain');
  const openBtn = document.getElementById('openGiftBtn');

  openBtn?.addEventListener('click', () => {
    main.hidden = false;
    document.body.classList.remove('gift-locked');
    gate.classList.add('is-opened');
    gate.setAttribute('aria-hidden', 'true');
    launchSparkles(75, 0.48, 0.5);
    musicController.start();
    if (isAllRead()) {
      requestAnimationFrame(() => initScratchCard());
    }
  });

  // Raspadinha do Vale-Presente
  document.getElementById('revealVoucherBtn')?.addEventListener('click', () => {
    revealVoucher(true);
  });

  document.getElementById('saveVoucherImgBtn')?.addEventListener('click', () => {
    saveVoucherAsImage();
  });

  // Toolbar: Modo Cinema
  document.getElementById('cinemaModeBtn')?.addEventListener('click', () => {
    openCinemaMode(false);
  });

  document.getElementById('replayCinemaFromBonusBtn')?.addEventListener('click', () => {
    openCinemaMode(true);
  });

  // Toolbar: Me surpreenda (abre uma carta fechada aleatória, ou qualquer uma se todas lidas)
  document.getElementById('surpriseLetterBtn')?.addEventListener('click', () => {
    if (messages.length === 0) return;
    const unreadIndices = messages
      .map((m, idx) => ({ id: m.id, idx }))
      .filter((x) => !readSet.has(x.id))
      .map((x) => x.idx);

    const pool = unreadIndices.length > 0 ? unreadIndices : messages.map((_, i) => i);
    const picked = pool[Math.floor(Math.random() * pool.length)];
    launchSparkles(32, 0.4, 0.5);
    openLetterModal(picked, false);
  });

  // Toolbar: Alternar envelopes / todas abertas
  document.getElementById('toggleExpandBtn')?.addEventListener('click', () => {
    allExpanded = !allExpanded;
    renderEnvelopes();
  });

  // Filtros
  document.querySelectorAll('.filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      activeFilter = chip.dataset.filter || 'all';
      renderEnvelopes();
    });
  });

  // Busca por nome/trecho
  document.getElementById('letterSearchInput')?.addEventListener('input', (e) => {
    searchQuery = e.target.value || '';
    renderEnvelopes();
  });

  // Retry de carregamento
  document.getElementById('retryLoadBtn')?.addEventListener('click', () => {
    loadMessages();
  });

  // Modal de carta
  document.getElementById('closeModalBtn')?.addEventListener('click', closeLetterModal);
  document.getElementById('letterBackdrop')?.addEventListener('click', closeLetterModal);

  document.getElementById('prevModalBtn')?.addEventListener('click', () => {
    navigateModal(-1);
  });

  document.getElementById('nextModalBtn')?.addEventListener('click', (e) => {
    if (e.currentTarget.dataset.action === 'bonus') {
      closeLetterModal();
      scrollToBonusSection();
      launchSparkles(60, 0.35, 0.5);
      return;
    }
    navigateModal(1);
  });

  document.getElementById('heartBtn')?.addEventListener('click', () => {
    const item = messages[activeModalIndex];
    if (!item) return;
    if (lovedSet.has(item.id)) {
      lovedSet.delete(item.id);
    } else {
      lovedSet.add(item.id);
      launchSparkles(30, 0.62, 0.5);
      showToast('♥ Carta guardada no coração!');
    }
    saveState();
    updateHeartUI(item);
    renderEnvelopes();
  });

  document.getElementById('saveCardImgBtn')?.addEventListener('click', () => {
    const item = messages[activeModalIndex];
    saveLetterAsImage(item);
  });

  // Modo Cinema controles
  document.getElementById('cinemaCloseBtn')?.addEventListener('click', () => closeCinemaMode(false));
  document.getElementById('cinemaPauseBtn')?.addEventListener('click', () => {
    setCinemaPaused(!cinemaPaused);
  });
  document.getElementById('cinemaPrevZone')?.addEventListener('click', () => {
    showCinemaSlide(cinemaIndex - 1);
  });
  document.getElementById('cinemaNextZone')?.addEventListener('click', () => {
    showCinemaSlide(cinemaIndex + 1);
  });
  document.getElementById('cinemaHeartBtn')?.addEventListener('click', () => {
    const item = messages[cinemaIndex];
    if (!item) return;
    if (lovedSet.has(item.id)) {
      lovedSet.delete(item.id);
    } else {
      lovedSet.add(item.id);
      launchSparkles(30, 0.72, 0.5);
    }
    saveState();
    updateCinemaHeartUI(item);
    renderEnvelopes();
  });

  // PDF / Impressão
  document.getElementById('saveGiftPdfBtn')?.addEventListener('click', enterPrintMode);
  document.getElementById('exitPrintModeBtn')?.addEventListener('click', exitPrintMode);

  // Teclado (Modal & Modo Cinema)
  document.addEventListener('keydown', (e) => {
    const modal = document.getElementById('letterModal');
    const modalVisible = modal && !modal.hidden;

    if (cinemaOpen) {
      if (e.key === 'Escape') closeCinemaMode(false);
      else if (e.key === 'ArrowRight') showCinemaSlide(cinemaIndex + 1);
      else if (e.key === 'ArrowLeft') showCinemaSlide(cinemaIndex - 1);
      else if (e.key === ' ') {
        e.preventDefault();
        setCinemaPaused(!cinemaPaused);
      }
      return;
    }

    if (modalVisible) {
      if (e.key === 'Escape') closeLetterModal();
      else if (e.key === 'ArrowRight') navigateModal(1);
      else if (e.key === 'ArrowLeft') navigateModal(-1);
    }
  });

  loadMessages();
});
