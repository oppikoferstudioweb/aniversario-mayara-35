/* ==========================================================================
   CONFIGURAÇÃO CENTRAL DO EVENTO — MAYARA · 35
   Fácil de atualizar caso mude a unidade da pizzaria, WhatsApp ou URL da planilha
   ========================================================================== */
const EVENT_CONFIG = {
  honoree: 'Mayara',
  age: 35,
  eventDateISO: '2026-12-19T19:00:00-03:00',
  eventEndISO: '2026-12-19T23:30:00-03:00',
  rsvpDeadline: '08/12/2026',

  // Dados do local — Unidade Village de France
  venueName: 'Jullia Pizzaria · Village de France',
  venueAddress: 'Rua Soror Angélica, 67 · Vila Ester, São Paulo – SP · CEP 02452-060',
  venueMapsQuery: 'Jullia Pizzaria Village de France Rua Soror Angélica 67 Vila Ester São Paulo SP',

  // WhatsApp do Wallace
  wallaceWhatsApp: '5511958464615',

  // Cole aqui a URL do Web App do Google Apps Script quando publicar a planilha
  googleScriptUrl: 'https://script.google.com/macros/s/AKfycbz412l8Dva4NLb4bbpfUG9GH5gKZEjzDr3a66zlQSUgCqmZ3MyYhJdbMXulaG0Io9Ka/exec'
};

const STORAGE_KEYS = {
  rsvp: 'mayara35_rsvp_v1',
  mural: 'mayara35_mural_v1'
};

const INITIAL_MESSAGES = [
  {
    name: 'Wallace',
    message: '35 anos da mulher que transforma meus dias em muita paz e alegria. Obrigado a cada um que vem celebrar essa surpresa com a gente!',
    date: 'Anfitrião'
  }
];

/* ==================== UTILITÁRIOS ==================== */
function showToast(text) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = text;
  toast.classList.add('is-visible');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 3200);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* ==================== 1. CORTINA & REVELAÇÕES ==================== */
function initIntroAndScroll() {
  const curtain = document.getElementById('introCurtain');
  const topNav = document.getElementById('topNav');

  setTimeout(() => {
    if (curtain) curtain.classList.add('is-done');
    document.body.classList.add('hero-ready');
  }, 1750);

  window.addEventListener('scroll', () => {
    if (!topNav) return;
    topNav.classList.toggle('is-scrolled', window.scrollY > 36);
  }, { passive: true });

  const revealEls = document.querySelectorAll('.reveal-up');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14 });
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // Efeito sutil de inclinação 3D no retrato em telas com mouse
  const stage = document.getElementById('portraitStage');
  if (stage && window.matchMedia('(pointer: fine)').matches) {
    stage.addEventListener('mousemove', (e) => {
      const rect = stage.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      stage.style.transform = `perspective(900px) rotateY(${x * 5}deg) rotateX(${-y * 5}deg)`;
    });
    stage.addEventListener('mouseleave', () => {
      stage.style.transform = 'perspective(900px) rotateY(0deg) rotateX(0deg)';
    });
  }
}

/* ==================== 2. CONTAGEM REGRESSIVA ==================== */
function initCountdown() {
  const targetTime = new Date(EVENT_CONFIG.eventDateISO).getTime();
  const daysEl = document.getElementById('cdDays');
  const hoursEl = document.getElementById('cdHours');
  const minsEl = document.getElementById('cdMins');
  const secsEl = document.getElementById('cdSecs');
  const statusEl = document.getElementById('countdownStatus');

  function pad(n) {
    return String(Math.max(0, n)).padStart(2, '0');
  }

  function tick() {
    const diff = targetTime - Date.now();
    if (diff <= 0) {
      daysEl.textContent = '00';
      hoursEl.textContent = '00';
      minsEl.textContent = '00';
      secsEl.textContent = '00';
      if (statusEl) statusEl.textContent = 'É hoje! Nos vemos às 19h!';
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    daysEl.textContent = pad(days);
    hoursEl.textContent = pad(hours);
    minsEl.textContent = pad(mins);
    secsEl.textContent = pad(secs);
  }

  tick();
  setInterval(tick, 1000);
}

/* ==================== 3. LOCAL, ROTAS & AGENDA (.ICS) ==================== */
function initVenueAndCalendar() {
  const venueNameEl = document.getElementById('venueName');
  const venueAddrEl = document.getElementById('venueAddress');
  if (venueNameEl) venueNameEl.textContent = EVENT_CONFIG.venueName;
  if (venueAddrEl) venueAddrEl.textContent = EVENT_CONFIG.venueAddress;

  const encodedQuery = encodeURIComponent(EVENT_CONFIG.venueMapsQuery);

  const gMaps = document.getElementById('linkGoogleMaps');
  const waze = document.getElementById('linkWaze');
  const appleMaps = document.getElementById('linkAppleMaps');

  if (gMaps) gMaps.href = `https://www.google.com/maps/search/?api=1&query=${encodedQuery}`;
  if (waze) waze.href = `https://waze.com/ul?q=${encodedQuery}&navigate=yes`;
  if (appleMaps) {
    appleMaps.href = `https://maps.apple.com/?q=${encodedQuery}`;
    const isApple = /iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent);
    if (isApple) appleMaps.classList.add('is-preferred');
  }

  // Copiar endereço
  const copyBtn = document.getElementById('copyAddressBtn');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(`${EVENT_CONFIG.venueName} — ${EVENT_CONFIG.venueAddress}`);
        showToast('Endereço copiado!');
      } catch {
        showToast('Copie manualmente o endereço acima.');
      }
    });
  }

  // Google Agenda & Agenda do Celular
  const gCal = document.getElementById('linkGoogleCalendar');
  const icsBtn = document.getElementById('downloadIcsBtn');
  const isAndroid = /Android/i.test(navigator.userAgent);
  const isApple = /iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent);

  const title = 'Mayara · 35 Anos (Local Surpresa)';
  const details = 'Comemoração dos 35 anos da Mayara! Psiu: o local é surpresa. Reserva em nome de Wallace.';
  const location = `${EVENT_CONFIG.venueName}, ${EVENT_CONFIG.venueAddress}`;

  const titleEnc = encodeURIComponent(title);
  const detailsEnc = encodeURIComponent(details);
  const locationEnc = encodeURIComponent(location);

  const queryParams = `action=TEMPLATE&text=${titleEnc}&dates=20261219T220000Z/20261220T023000Z&details=${detailsEnc}&location=${locationEnc}`;
  const webUrl = `https://calendar.google.com/calendar/render?${queryParams}`;

  if (gCal) {
    if (isAndroid) {
      // No Android, tenta abrir direto o criador de eventos do app de calendário nativo via Intent do Android
      const startMs = new Date(EVENT_CONFIG.eventDateISO).getTime();
      const endMs = new Date(EVENT_CONFIG.eventEndISO).getTime();
      gCal.removeAttribute('target');
      gCal.href = `intent://content/com.android.calendar/events#Intent;action=android.intent.action.INSERT;type=vnd.android.cursor.item/event;S.title=${titleEnc};S.description=${detailsEnc};S.eventLocation=${locationEnc};l.beginTime=${startMs};l.endTime=${endMs};S.browser_fallback_url=${encodeURIComponent(webUrl)};end;`;
    } else {
      gCal.href = webUrl;
    }
  }

  // Ajusta rótulos dos botões de calendário de acordo com o aparelho
  if (icsBtn) {
    if (isApple) {
      icsBtn.textContent = 'Calendário do iPhone';
      icsBtn.classList.add('is-preferred');
    } else if (isAndroid) {
      icsBtn.textContent = 'Salvar no Celular (.ics)';
    }
  }

  // Feedback ao tocar no botão de calendário
  if (icsBtn) {
    icsBtn.addEventListener('click', () => {
      showToast('Abrindo seu calendário...');
    });
  }

  // WhatsApp dúvidas
  const waBtn = document.getElementById('whatsappDoubtBtn');
  if (waBtn) {
    const text = encodeURIComponent('Oi Wallace! Tenho uma dúvida sobre a comemoração dos 35 anos da Mayara.');
    waBtn.href = `https://wa.me/${EVENT_CONFIG.wallaceWhatsApp}?text=${text}`;
  }
}

/* ==================== 4. RSVP & MURAL DE RECADOS ==================== */
function getLocalMural() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.mural));
    if (Array.isArray(saved) && saved.length > 0) return saved;
  } catch { /* ignore */ }
  return [...INITIAL_MESSAGES];
}

function saveLocalMural(items) {
  localStorage.setItem(STORAGE_KEYS.mural, JSON.stringify(items));
}

let muralAllItems = [];
let muralExpanded = false;
const MURAL_PREVIEW_LIMIT = 3;

function formatMuralDate(raw) {
  if (!raw) return '19/12';
  const str = String(raw).trim();
  if (/^\d{2}\/\d{2}$/.test(str) || str === 'Anfitrião' || str === 'Agora') return str;
  const cleaned = str.replace(/\s*\(.*\)$/, '');
  const parsed = new Date(cleaned);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  }
  return str.slice(0, 10);
}

function renderMural(items) {
  muralAllItems = Array.isArray(items) ? items : [];
  const grid = document.getElementById('muralGrid');
  const moreWrap = document.getElementById('muralMoreWrap');
  const toggleBtn = document.getElementById('muralToggleBtn');
  if (!grid) return;

  const visibleItems = muralExpanded
    ? muralAllItems
    : muralAllItems.slice(0, MURAL_PREVIEW_LIMIT);

  grid.innerHTML = visibleItems
    .map(
      (item) => `
      <article class="mural-card">
        <p class="mural-quote">“${escapeHtml(item.message)}”</p>
        <div class="mural-author">
          <span>${escapeHtml(item.name)}</span>
          <span>${escapeHtml(formatMuralDate(item.date))}</span>
        </div>
      </article>
    `
    )
    .join('');

  if (moreWrap && toggleBtn) {
    if (muralAllItems.length > MURAL_PREVIEW_LIMIT) {
      moreWrap.hidden = false;
      toggleBtn.textContent = muralExpanded
        ? 'Mostrar menos recados'
        : `Ver todos os recados (${muralAllItems.length})`;
    } else {
      moreWrap.hidden = true;
    }
  }
}

async function fetchRemoteMural() {
  if (!EVENT_CONFIG.googleScriptUrl) {
    renderMural(getLocalMural());
    return;
  }
  try {
    const res = await fetch(`${EVENT_CONFIG.googleScriptUrl}?action=mural`);
    const data = await res.json();
    if (Array.isArray(data.messages) && data.messages.length > 0) {
      renderMural(data.messages);
      return;
    }
  } catch { /* fallback local */ }
  renderMural(getLocalMural());
}

function initRsvpAndMural() {
  const form = document.getElementById('rsvpForm');
  const confirmedState = document.getElementById('rsvpConfirmedState');
  const attendingFields = document.getElementById('attendingFields');
  const syncNote = document.getElementById('rsvpSyncNote');
  const editBtn = document.getElementById('editRsvpBtn');

  if (syncNote) {
    syncNote.textContent = EVENT_CONFIG.googleScriptUrl
      ? 'Sua resposta será salva automaticamente na lista oficial.'
      : 'Modo demonstração local ativo — pronto para conectar à planilha Google.';
  }

  // Toggle comparecimento
  form.querySelectorAll('input[name="attendance"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      const going = radio.value === 'sim' && radio.checked;
      attendingFields.hidden = !going;
    });
  });

  // Steppers adultos / crianças
  form.querySelectorAll('.stepper-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const min = Number(input.min || 0);
      const max = Number(input.max || 10);
      const delta = Number(btn.dataset.delta || 0);
      const next = Math.min(max, Math.max(min, Number(input.value) + delta));
      input.value = next;
    });
  });

  function showConfirmedView(payload) {
    form.hidden = true;
    confirmedState.hidden = false;

    const headline = document.getElementById('confirmedHeadline');
    const summary = document.getElementById('confirmedSummary');

    if (payload.attendance === 'sim') {
      headline.textContent = `Que alegria, ${payload.name.split(' ')[0]}!`;
      const kidsText = payload.children > 0 ? ` e ${payload.children} criança(s)` : '';
      summary.textContent = `Confirmado para ${payload.adults} adulto(s)${kidsText} no dia 19/12 às 19h.`;
    } else {
      headline.textContent = `Agradecemos por avisar, ${payload.name.split(' ')[0]}`;
      summary.textContent = 'Sentiremos sua falta, mas seu carinho faz parte dessa celebração.';
    }
  }

  // Restaurar resposta salva no mesmo aparelho
  try {
    const savedRsvp = JSON.parse(localStorage.getItem(STORAGE_KEYS.rsvp));
    if (savedRsvp && savedRsvp.name) {
      document.getElementById('guestName').value = savedRsvp.name;
      document.getElementById('adultsCount').value = savedRsvp.adults || 1;
      document.getElementById('childrenCount').value = savedRsvp.children || 0;
      document.getElementById('companionsNames').value = savedRsvp.companions || '';
      document.getElementById('guestMessage').value = savedRsvp.message || '';
      const radio = form.querySelector(`input[name="attendance"][value="${savedRsvp.attendance}"]`);
      if (radio) {
        radio.checked = true;
        attendingFields.hidden = savedRsvp.attendance !== 'sim';
      }
      showConfirmedView(savedRsvp);
    }
  } catch { /* ignore */ }

  if (editBtn) {
    editBtn.addEventListener('click', () => {
      confirmedState.hidden = true;
      form.hidden = false;
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nameInput = document.getElementById('guestName');
    const name = nameInput.value.trim();

    if (!name) {
      nameInput.focus();
      showToast('Por favor, informe seu nome completo.');
      return;
    }

    const attendance = form.querySelector('input[name="attendance"]:checked').value;
    const adults = attendance === 'sim' ? Number(document.getElementById('adultsCount').value) : 0;
    const children = attendance === 'sim' ? Number(document.getElementById('childrenCount').value) : 0;
    const companions = attendance === 'sim' ? document.getElementById('companionsNames').value.trim() : '';
    const message = document.getElementById('guestMessage').value.trim();

    const payload = {
      name,
      attendance,
      adults,
      children,
      companions,
      message,
      submittedAt: new Date().toISOString()
    };

    const submitBtn = document.getElementById('rsvpSubmitBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Enviando...';

    // Salva localmente
    localStorage.setItem(STORAGE_KEYS.rsvp, JSON.stringify(payload));

    // Adiciona recado no mural local se preenchido
    if (message) {
      const currentMural = getLocalMural();
      const filtered = currentMural.filter((m) => !(m.name === name && m.message === message));
      filtered.unshift({ name, message, date: 'Agora' });
      saveLocalMural(filtered);
      renderMural(filtered);
    }

    // Envia para Google Apps Script se configurado
    if (EVENT_CONFIG.googleScriptUrl) {
      try {
        await fetch(EVENT_CONFIG.googleScriptUrl, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });
      } catch {
        showToast('Salvo no aparelho; verifique a conexão com a planilha.');
      }
    }

    submitBtn.disabled = false;
    submitBtn.innerHTML = '<span>Enviar Confirmação</span>';
    showConfirmedView(payload);
    showToast('Confirmação registrada com sucesso!');
  });

  // Imprimir / Salvar PDF dos Recados (Presente 23/12)
  const printBtn = document.getElementById('printMuralBtn');
  if (printBtn) {
    printBtn.addEventListener('click', () => window.print());
  }

  // Expandir / recolher recados quando houver mais de 3
  const muralToggleBtn = document.getElementById('muralToggleBtn');
  if (muralToggleBtn) {
    muralToggleBtn.addEventListener('click', () => {
      muralExpanded = !muralExpanded;
      renderMural(muralAllItems);
    });
  }

  fetchRemoteMural();
}

/* ==================== 5. MÚSICA AMBIENTE (VIVA LA VIDA) ==================== */
function initMusicPlayer() {
  const audio = document.getElementById('bgAudio');
  const pill = document.getElementById('musicPill');
  const label = document.getElementById('musicLabel');
  if (!audio || !pill || !label) return;

  let userPaused = false;
  let fadeTimer = null;

  function setPlayingUI(playing) {
    pill.classList.toggle('is-playing', playing);
    pill.setAttribute('aria-pressed', String(playing));
    label.textContent = playing ? 'Viva la Vida' : 'Tocar música';
  }

  function fadeInPlay() {
    clearInterval(fadeTimer);
    audio.volume = 0;
    const p = audio.play();
    if (!p) return;
    p.then(() => {
      setPlayingUI(true);
      let vol = 0;
      fadeTimer = setInterval(() => {
        vol = Math.min(0.42, vol + 0.03);
        audio.volume = vol;
        if (vol >= 0.42) clearInterval(fadeTimer);
      }, 90);
    }).catch(() => {
      setPlayingUI(false);
    });
  }

  // Só exibe a pílula se o arquivo assets/viva-la-vida.mp3 existir e carregar
  audio.addEventListener('canplay', () => {
    pill.hidden = false;
  }, { once: true });

  // Tenta iniciar suavemente após a cortina; se o celular bloquear, inicia no 1º toque
  setTimeout(() => {
    if (!pill.hidden && !userPaused && audio.paused) {
      fadeInPlay();
    }
  }, 1950);

  function unlockOnFirstTap(e) {
    if (pill.contains(e.target) || userPaused || !audio.paused || pill.hidden) return;
    fadeInPlay();
    document.removeEventListener('pointerdown', unlockOnFirstTap);
  }
  document.addEventListener('pointerdown', unlockOnFirstTap, { passive: true });

  pill.addEventListener('click', () => {
    if (audio.paused) {
      userPaused = false;
      fadeInPlay();
    } else {
      userPaused = true;
      clearInterval(fadeTimer);
      audio.pause();
      setPlayingUI(false);
    }
  });
}

/* ==================== INICIALIZAÇÃO ==================== */
document.addEventListener('DOMContentLoaded', () => {
  initIntroAndScroll();
  initCountdown();
  initVenueAndCalendar();
  initRsvpAndMural();
  initMusicPlayer();
});
