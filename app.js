// Data do evento: 13 de março de 2027 às 19h30 (Horário de Brasília)
const EVENT_DATE = new Date('2027-03-13T19:30:00-03:00');

// Cole aqui a URL do Web App do Google Apps Script quando publicar sua planilha
const APPS_SCRIPT_URL = '';

const cover = document.querySelector('#cover');
const openingVideo = document.querySelector('#openingVideo');
const skipIntroButton = document.querySelector('#skipIntro');
const soundToggle = document.querySelector('#soundToggle');
const lightFlash = document.querySelector('#lightFlash');
const invite = document.querySelector('#invite');
const countdownText = document.querySelector('[data-countdown-text]');

const menuToggle = document.querySelector('#menuToggle');
const navDrawer = document.querySelector('#navDrawer');
const closeDrawer = document.querySelector('#closeDrawer');
const drawerOpenRsvp = document.querySelector('#drawerOpenRsvp');

const rsvpModal = document.querySelector('#rsvpModal');
const closeRsvpModal = document.querySelector('#closeRsvpModal');
const openRsvpTop = document.querySelector('#openRsvpTop');
const openRsvpCard = document.querySelector('#openRsvpCard');
const openRsvpFooter = document.querySelector('#openRsvpFooter');

const rsvpForm = document.querySelector('#rsvpForm');
const rsvpFeedback = document.querySelector('#rsvpFeedback');

let hasRevealedInvite = false;
let flashStarted = false;
let safetyTimer = null;

function revealInvitePage() {
  if (hasRevealedInvite) return;
  hasRevealedInvite = true;
  if (safetyTimer) window.clearTimeout(safetyTimer);

  if (openingVideo) {
    openingVideo.pause();
  }

  lightFlash?.classList.remove('is-done');
  lightFlash?.classList.add('is-active');
  cover?.classList.add('is-fading-out');

  window.setTimeout(() => {
    if (cover) cover.hidden = true;
    if (invite) {
      invite.hidden = false;
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    window.setTimeout(() => {
      if (!lightFlash) return;
      lightFlash.classList.remove('is-active');

      window.setTimeout(() => {
        lightFlash.classList.add('is-done');
        lightFlash.hidden = true;
        lightFlash.remove();
      }, 800);
    }, 140);
  }, 520);
}

function scheduleSafety() {
  if (hasRevealedInvite || !openingVideo) return;
  const durationMs =
    Number.isFinite(openingVideo.duration) && openingVideo.duration > 0
      ? openingVideo.duration * 1000
      : 6500;
  window.clearTimeout(safetyTimer);
  safetyTimer = window.setTimeout(revealInvitePage, durationMs + 2000);
}

function tryPlayVideo() {
  if (!openingVideo || hasRevealedInvite) return;
  openingVideo.muted = true;
  openingVideo.playsInline = true;
  const playPromise = openingVideo.play();
  if (playPromise && typeof playPromise.then === 'function') {
    playPromise
      .then(scheduleSafety)
      .catch(() => {
        // Não pula imediatamente para a página no iPhone se o autoplay for bloqueado.
        // Mantém a tela de abertura e tenta novamente no primeiro toque do usuário.
        scheduleSafety();
      });
  } else {
    scheduleSafety();
  }
}

function startOpeningVideo() {
  if (!openingVideo) {
    revealInvitePage();
    return;
  }

  const onTimeUpdate = () => {
    if (flashStarted || !Number.isFinite(openingVideo.duration) || openingVideo.duration <= 0) return;
    // Nos últimos ~0.85s do vídeo, inicia o clarão suave para o fade
    if (openingVideo.currentTime >= openingVideo.duration - 0.85) {
      flashStarted = true;
      lightFlash?.classList.add('is-active');
    }
  };

  const onEnded = () => {
    openingVideo.removeEventListener('timeupdate', onTimeUpdate);
    revealInvitePage();
  };

  openingVideo.addEventListener('timeupdate', onTimeUpdate);
  openingVideo.addEventListener('ended', onEnded, { once: true });
  openingVideo.addEventListener('loadedmetadata', scheduleSafety, { once: true });
  openingVideo.addEventListener('canplay', () => {
    if (!hasRevealedInvite && openingVideo.paused) {
      tryPlayVideo();
    }
  }, { once: true });
  openingVideo.addEventListener('error', () => {
    openingVideo.removeEventListener('timeupdate', onTimeUpdate);
    revealInvitePage();
  }, { once: true });

  // No iPhone (ex.: Modo de Baixo Consumo), permite iniciar/destravar no primeiro toque
  const onFirstTouch = () => {
    if (!hasRevealedInvite && openingVideo.paused) {
      tryPlayVideo();
    }
  };
  document.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
  document.addEventListener('click', onFirstTouch, { once: true });

  tryPlayVideo();
}

// Botão opcional de som (se existir #soundToggle no HTML)
soundToggle?.addEventListener('click', async (event) => {
  event.stopPropagation();
  if (!openingVideo) return;
  openingVideo.muted = false;
  openingVideo.volume = 1;
  try {
    await openingVideo.play();
    soundToggle.textContent = 'som ligado';
    soundToggle.setAttribute('aria-pressed', 'true');
  } catch {
    openingVideo.muted = true;
    soundToggle.textContent = 'ativar som';
    soundToggle.setAttribute('aria-pressed', 'false');
  }
});

function updateCountdown() {
  if (!countdownText) return;
  const remaining = Math.max(0, EVENT_DATE.getTime() - Date.now());
  const days = Math.floor(remaining / 86400000);
  const hours = Math.floor((remaining / 3600000) % 24);
  const minutes = Math.floor((remaining / 60000) % 60);

  const dd = String(days).padStart(2, '0');
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  countdownText.textContent = `${dd} dias • ${hh}h • ${mm}m`;
}

function setDrawerOpen(open) {
  if (!navDrawer) return;
  navDrawer.hidden = !open;
  menuToggle?.setAttribute('aria-expanded', String(open));
}

function setRsvpModalOpen(open) {
  if (!rsvpModal) return;
  rsvpModal.hidden = !open;
  if (open) {
    window.setTimeout(() => document.querySelector('#guestName')?.focus(), 40);
  }
}

async function handleRsvp(event) {
  event.preventDefault();
  const submitButton = rsvpForm.querySelector('button[type="submit"]');
  const formData = new FormData(rsvpForm);

  if (formData.get('website')) return;

  const name = String(formData.get('guestName') || '').trim();
  const attendance = String(formData.get('attendance') || '');
  const guests = String(formData.get('guests') || '0');
  const notes = String(formData.get('notes') || '').trim();
  const firstName = name.split(' ')[0];
  const isComing = attendance === 'Sim';

  if (!name) return;

  submitButton.disabled = true;
  submitButton.textContent = 'enviando...';

  if (APPS_SCRIPT_URL) {
    try {
      await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          name,
          attendance,
          guests,
          notes,
        }),
      });
    } catch (error) {
      rsvpFeedback.hidden = false;
      rsvpFeedback.innerHTML = '<strong>Ops!</strong> Não foi possível enviar agora. Tente novamente em instantes.';
      submitButton.disabled = false;
      submitButton.textContent = 'Enviar confirmação';
      return;
    }
  }

  rsvpFeedback.hidden = false;
  rsvpFeedback.innerHTML = isComing
    ? `<strong>Que alegria, ${firstName}!</strong><br />Sua presença está confirmada. Nos vemos dia 13 de março de 2027.`
    : `<strong>Obrigada por avisar, ${firstName}.</strong><br />Você estará presente em pensamento nessa noite especial.`;
  submitButton.textContent = 'confirmação enviada ✓';
}

skipIntroButton?.addEventListener('click', revealInvitePage);

menuToggle?.addEventListener('click', () => setDrawerOpen(true));
closeDrawer?.addEventListener('click', () => setDrawerOpen(false));
navDrawer?.addEventListener('click', (event) => {
  if (event.target === navDrawer) setDrawerOpen(false);
});
navDrawer?.querySelectorAll('[data-close-drawer]').forEach((el) => {
  el.addEventListener('click', () => setDrawerOpen(false));
});

drawerOpenRsvp?.addEventListener('click', () => {
  setDrawerOpen(false);
  setRsvpModalOpen(true);
});

[openRsvpTop, openRsvpCard, openRsvpFooter].forEach((btn) => {
  btn?.addEventListener('click', () => setRsvpModalOpen(true));
});

closeRsvpModal?.addEventListener('click', () => setRsvpModalOpen(false));
rsvpModal?.addEventListener('click', (event) => {
  if (event.target === rsvpModal) setRsvpModalOpen(false);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    setDrawerOpen(false);
    setRsvpModalOpen(false);
  }
});

rsvpForm?.addEventListener('submit', handleRsvp);
updateCountdown();
window.setInterval(updateCountdown, 30000);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startOpeningVideo, { once: true });
} else {
  startOpeningVideo();
}