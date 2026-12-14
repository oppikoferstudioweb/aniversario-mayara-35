const GOOGLE_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbz412l8Dva4NLb4bbpfUG9GH5gKZEjzDr3a66zlQSUgCqmZ3MyYhJdbMXulaG0Io9Ka/exec';

const FALLBACK_MESSAGES = [
  {
    name: 'Wallace Oppikofer',
    message:
      '35 anos da mulher que transforma meus dias em muita paz e alegria. Obrigado a cada um que vem celebrar esse dia especial com a gente!',
    date: 'Anfitrião'
  }
];

let messages = [];
let readSet = new Set();
let lovedSet = new Set();
let activeModalIndex = 0;
let allExpanded = false;

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(raw) {
  if (!raw) return '19/12';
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

/* ==================== BRILHOS EM CHAMPANHE & TERRACOTA ==================== */
function launchSparkles(count = 60, originY = 0.5) {
  const canvas = document.getElementById('sparkleCanvas');
  if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ['#C7A97B', '#B97463', '#5D7565', '#F7F4EE'];
  const particles = Array.from({ length: count }, () => ({
    x: canvas.width * (0.25 + Math.random() * 0.5),
    y: canvas.height * originY,
    vx: (Math.random() - 0.5) * 8,
    vy: -Math.random() * 7 - 2,
    size: Math.random() * 4 + 2,
    alpha: 1,
    color: colors[Math.floor(Math.random() * colors.length)]
  }));

  let frame = 0;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.16;
      p.alpha -= 0.015;
      if (p.alpha > 0) {
        alive = true;
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
    frame += 1;
    if (alive && frame < 130) requestAnimationFrame(draw);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  requestAnimationFrame(draw);
}

/* ==================== MÚSICA (VIVA LA VIDA) ==================== */
function setupMusic() {
  const audio = document.getElementById('bgAudio');
  const pill = document.getElementById('musicPill');
  const label = document.getElementById('musicLabel');
  if (!audio || !pill || !label) return { start: () => {} };

  let fadeTimer = null;

  function setUI(playing) {
    pill.classList.toggle('is-playing', playing);
    pill.setAttribute('aria-pressed', String(playing));
    label.textContent = playing ? 'Viva la Vida' : 'Tocar música';
  }

  function startFadeIn() {
    clearInterval(fadeTimer);
    audio.volume = 0;
    const playPromise = audio.play();
    if (!playPromise) return;
    playPromise
      .then(() => {
        pill.hidden = false;
        setUI(true);
        let vol = 0;
        fadeTimer = setInterval(() => {
          vol = Math.min(0.45, vol + 0.03);
          audio.volume = vol;
          if (vol >= 0.45) clearInterval(fadeTimer);
        }, 90);
      })
      .catch(() => {
        pill.hidden = false;
        setUI(false);
      });
  }

  pill.addEventListener('click', () => {
    if (audio.paused) startFadeIn();
    else {
      clearInterval(fadeTimer);
      audio.pause();
      setUI(false);
    }
  });

  return { start: startFadeIn };
}

/* ==================== PROGRESSO & ENVELOPES ==================== */
function updateProgress() {
  const fill = document.getElementById('progressFill');
  const label = document.getElementById('progressLabel');
  const total = messages.length;
  const opened = readSet.size;
  const pct = total > 0 ? Math.round((opened / total) * 100) : 0;

  if (fill) fill.style.width = `${pct}%`;
  if (label) label.textContent = `${opened} de ${total} abertas`;
}

function renderEnvelopes() {
  const grid = document.getElementById('envelopesGrid');
  if (!grid) return;

  grid.innerHTML = messages
    .map((item, idx) => {
      const isRead = readSet.has(idx);
      const isLoved = lovedSet.has(idx);

      if (allExpanded) {
        return `
          <article class="envelope-card is-expanded is-read">
            <p class="env-expanded-msg">“${escapeHtml(item.message)}”</p>
            <div class="letter-sheet-footer">
              <div>
                <span class="letter-from-label">Com carinho</span>
                <strong class="letter-from-name">${escapeHtml(item.name)}</strong>
              </div>
              <span class="letter-date">${escapeHtml(formatDate(item.date))}</span>
            </div>
          </article>
        `;
      }

      return `
        <button type="button" class="envelope-card ${isRead ? 'is-read' : ''}" data-idx="${idx}">
          <span class="env-wax-dot" aria-hidden="true">${isRead ? '✓' : escapeHtml(getInitials(item.name))}</span>
          <strong class="env-sender">${escapeHtml(item.name)}</strong>
          <span class="env-status">${isLoved ? '♥ Guardada no coração' : isRead ? 'Carta lida' : 'Toque para abrir'}</span>
        </button>
      `;
    })
    .join('');

  if (!allExpanded) {
    grid.querySelectorAll('.envelope-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        openLetterModal(idx);
      });
    });
  }

  updateProgress();
}

/* ==================== MODAL DE CARTA ==================== */
function updateHeartUI(idx) {
  const heartBtn = document.getElementById('heartBtn');
  const heartText = document.getElementById('heartText');
  const loved = lovedSet.has(idx);
  if (heartBtn) heartBtn.classList.toggle('is-loved', loved);
  if (heartText) heartText.textContent = loved ? 'Guardada' : 'Amei';
}

function openLetterModal(idx) {
  if (idx < 0 || idx >= messages.length) return;
  activeModalIndex = idx;
  readSet.add(idx);

  const item = messages[idx];
  const modal = document.getElementById('letterModal');
  document.getElementById('modalAuthor').textContent = item.name;
  document.getElementById('modalMessage').textContent = item.message;
  document.getElementById('modalDate').textContent = formatDate(item.date);
  updateHeartUI(idx);

  if (modal) modal.hidden = false;
  renderEnvelopes();
}

function closeLetterModal() {
  const modal = document.getElementById('letterModal');
  if (modal) modal.hidden = true;
}

async function loadMessages() {
  try {
    const res = await fetch(`${GOOGLE_SCRIPT_URL}?action=mural`);
    const data = await res.json();
    if (Array.isArray(data.messages) && data.messages.length > 0) {
      messages = data.messages;
    } else {
      messages = [...FALLBACK_MESSAGES];
    }
  } catch {
    messages = [...FALLBACK_MESSAGES];
  }
  renderEnvelopes();
}

/* ==================== INICIALIZAÇÃO ==================== */
document.addEventListener('DOMContentLoaded', () => {
  const gate = document.getElementById('giftGate');
  const main = document.getElementById('giftMain');
  const openBtn = document.getElementById('openGiftBtn');
  const music = setupMusic();

  openBtn?.addEventListener('click', () => {
    main.hidden = false;
    document.body.classList.remove('gift-locked');
    gate.classList.add('is-opened');
    launchSparkles(70, 0.5);
    music.start();
  });

  document.getElementById('closeModalBtn')?.addEventListener('click', closeLetterModal);
  document.getElementById('letterBackdrop')?.addEventListener('click', closeLetterModal);

  document.getElementById('nextModalBtn')?.addEventListener('click', () => {
    const nextIdx = (activeModalIndex + 1) % messages.length;
    openLetterModal(nextIdx);
  });

  document.getElementById('heartBtn')?.addEventListener('click', () => {
    if (lovedSet.has(activeModalIndex)) {
      lovedSet.delete(activeModalIndex);
    } else {
      lovedSet.add(activeModalIndex);
      launchSparkles(28, 0.65);
    }
    updateHeartUI(activeModalIndex);
    renderEnvelopes();
  });

  document.getElementById('saveGiftPdfBtn')?.addEventListener('click', () => {
    allExpanded = true;
    renderEnvelopes();
    const restore = () => {
      allExpanded = false;
      renderEnvelopes();
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    setTimeout(() => window.print(), 120);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLetterModal();
  });

  loadMessages();
});
