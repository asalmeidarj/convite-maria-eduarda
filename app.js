// Data do evento: 13 de março de 2027 às 19h30 (Horário de Brasília)
const EVENT_DATE = new Date('2027-03-13T19:30:00-03:00');

// Cole aqui a URL do Web App do Google Apps Script quando publicar sua planilha
const APPS_SCRIPT_URL = '';

const cover = document.querySelector('#cover');
const openInviteButton = document.querySelector('#openInvite');
const openingVideo = document.querySelector('#openingVideo');
const lightFlash = document.querySelector('#lightFlash');
const invite = document.querySelector('#invite');
const countdown = document.querySelector('#countdown');
const rsvpForm = document.querySelector('#rsvpForm');
const rsvpFeedback = document.querySelector('#rsvpFeedback');

let isTransitioning = false;
let hasRevealedInvite = false;
let flashStarted = false;

function revealInvitePage() {
  if (hasRevealedInvite) return;
  hasRevealedInvite = true;

  lightFlash.classList.add('is-active');

  window.setTimeout(() => {
    cover.hidden = true;
    invite.hidden = false;
    window.scrollTo({ top: 0, behavior: 'auto' });

    window.setTimeout(() => {
      lightFlash.classList.remove('is-active');
    }, 140);

    document.querySelectorAll('.reveal').forEach((element, index) => {
      window.setTimeout(() => element.classList.add('is-visible'), 90 * index);
    });
  }, 520);
}

function runFallbackLightTransition() {
  cover.classList.remove('is-playing');
  cover.classList.add('is-fallback-opening');
  if (openingVideo) openingVideo.hidden = true;
  window.setTimeout(revealInvitePage, 780);
}

function openInvite() {
  if (isTransitioning) return;
  isTransitioning = true;
  openInviteButton.setAttribute('aria-expanded', 'true');

  if (!openingVideo) {
    runFallbackLightTransition();
    return;
  }

  openingVideo.hidden = false;
  openingVideo.currentTime = 0;

  const onTimeUpdate = () => {
    if (flashStarted || !Number.isFinite(openingVideo.duration) || openingVideo.duration <= 0) return;
    // Nos últimos ~0.85s do vídeo (quando a luz já tomou a tela), inicia o clarão suave
    if (openingVideo.currentTime >= openingVideo.duration - 0.85) {
      flashStarted = true;
      lightFlash.classList.add('is-active');
    }
  };

  const onEnded = () => {
    openingVideo.removeEventListener('timeupdate', onTimeUpdate);
    revealInvitePage();
  };

  openingVideo.addEventListener('timeupdate', onTimeUpdate);
  openingVideo.addEventListener('ended', onEnded, { once: true });
  openingVideo.addEventListener('error', () => {
    openingVideo.removeEventListener('timeupdate', onTimeUpdate);
    runFallbackLightTransition();
  }, { once: true });

  const playPromise = openingVideo.play();
  if (playPromise && typeof playPromise.then === 'function') {
    playPromise
      .then(() => {
        cover.classList.add('is-playing');
        // Segurança caso algum navegador não dispare 'ended' em vídeos curtos
        const safetyMs = (Number.isFinite(openingVideo.duration) ? openingVideo.duration * 1000 : 5200) + 1200;
        window.setTimeout(revealInvitePage, safetyMs);
      })
      .catch(() => {
        openingVideo.removeEventListener('timeupdate', onTimeUpdate);
        runFallbackLightTransition();
      });
  } else {
    cover.classList.add('is-playing');
  }
}

function updateCountdown() {
  const remaining = Math.max(0, EVENT_DATE.getTime() - Date.now());
  const days = Math.floor(remaining / 86400000);
  const hours = Math.floor((remaining / 3600000) % 24);
  const minutes = Math.floor((remaining / 60000) % 60);
  const seconds = Math.floor((remaining / 1000) % 60);
  const values = { days, hours, minutes, seconds };

  Object.entries(values).forEach(([unit, value]) => {
    const target = countdown?.querySelector(`[data-unit="${unit}"]`);
    if (target) target.textContent = String(value).padStart(2, '0');
  });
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
      submitButton.innerHTML = 'enviar confirmação <span>↗</span>';
      return;
    }
  }

  rsvpFeedback.hidden = false;
  rsvpFeedback.innerHTML = isComing
    ? `<strong>Que alegria, ${firstName}!</strong><br />Sua presença está confirmada. Nos vemos dia 13 de março de 2027.`
    : `<strong>Obrigada por avisar, ${firstName}.</strong><br />Você estará presente em pensamento nessa noite especial.`;
  submitButton.textContent = 'confirmação enviada ✓';
}

openInviteButton.addEventListener('click', openInvite);
rsvpForm.addEventListener('submit', handleRsvp);
updateCountdown();
window.setInterval(updateCountdown, 1000);

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add('is-visible');
    });
  },
  { threshold: 0.12 }
);

document.querySelectorAll('.reveal').forEach((element) => observer.observe(element));
