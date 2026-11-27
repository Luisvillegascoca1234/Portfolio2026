"use strict";

const weekdays = {
  lunes: "Lunes",
  martes: "Martes",
  miercoles: "Miércoles",
  jueves: "Jueves",
  viernes: "Viernes",
  sabado: "Sábado",
};

const levels = {
  inicial: "Inicial",
  intermedio: "Intermedio",
  avanzado: "Avanzado",
};

const classes = [
  {
    id: "fuerza-base",
    name: "Fuerza base",
    goal: "fuerza",
    category: "Fuerza",
    image: "assets/class-1.webp",
    clip: "assets/training-strength.mp4",
    short: "Domina los movimientos básicos y aumenta la carga a tu ritmo.",
    description: "Trabaja sentadillas, empujes y peso muerto con ejercicios de técnica y series progresivas. El entrenamiento se adapta a tu experiencia.",
    duration: 50,
    intensity: 3,
    preview: ["Preparación del movimiento", "Técnica y control", "Series con carga progresiva"],
    sessions: [
      { day: "lunes", time: "07:00", level: "inicial" },
      { day: "miercoles", time: "18:30", level: "intermedio" },
      { day: "viernes", time: "19:30", level: "avanzado" },
      { day: "sabado", time: "10:00", level: "inicial" },
    ],
  },
  {
    id: "circuito-atletico",
    name: "Circuito atlético",
    goal: "condicion",
    category: "Condición",
    image: "assets/class-2.webp",
    clip: "assets/training-conditioning.mp4",
    short: "Entrena resistencia con intervalos y estaciones de cuerpo completo.",
    description: "Combina rondas de trabajo, pausas cortas y ejercicios de coordinación. La sesión alterna estaciones para que puedas ajustar tu esfuerzo en cada bloque.",
    duration: 45,
    intensity: 4,
    preview: ["Activación y coordinación", "Intervalos en circuito", "Recuperación entre rondas"],
    sessions: [
      { day: "martes", time: "12:30", level: "intermedio" },
      { day: "jueves", time: "19:00", level: "avanzado" },
      { day: "viernes", time: "07:00", level: "inicial" },
      { day: "sabado", time: "11:30", level: "intermedio" },
    ],
  },
  {
    id: "movilidad-activa",
    name: "Movilidad activa",
    goal: "movilidad",
    category: "Movilidad",
    image: "assets/class-3.webp",
    clip: "assets/training-mobility.mp4",
    short: "Gana control en tus movimientos y suelta la tensión del entrenamiento.",
    description: "Explora movimientos de cadera, hombros y columna con respiración y rangos cómodos. Ideal para complementar tu entrenamiento de fuerza.",
    duration: 40,
    intensity: 2,
    preview: ["Respiración y activación", "Movilidad de hombros y cadera", "Control del rango de movimiento"],
    sessions: [
      { day: "lunes", time: "17:00", level: "inicial" },
      { day: "miercoles", time: "08:00", level: "inicial" },
      { day: "jueves", time: "16:30", level: "intermedio" },
      { day: "sabado", time: "09:00", level: "inicial" },
    ],
  },
];

const filters = document.querySelector("#filters");
const classResults = document.querySelector("#class-results");
const resultsCount = document.querySelector("#results-count");
const noResults = document.querySelector("#no-results");
const resetFilters = document.querySelector("#reset-filters");
const classTemplate = document.querySelector("#class-template");

const classDialog = document.querySelector("#class-dialog");
const detailSchedule = document.querySelector("#detail-schedule");
const detailLevel = document.querySelector("#detail-level");
const detailMedia = document.querySelector("#detail-media");
const detailVideo = document.querySelector("#detail-video");
const previewStage = document.querySelector("#preview-stage");
const previewImage = document.querySelector("#preview-image");
const previewCaption = document.querySelector("#preview-caption");
const previewProgress = document.querySelector("#preview-progress");
const playPreview = document.querySelector("#play-preview");

const bookingDialog = document.querySelector("#booking-dialog");
const bookingForm = document.querySelector("#booking-form");
const bookingClass = document.querySelector("#booking-class");
const bookingSchedule = document.querySelector("#booking-schedule");
const bookingFields = document.querySelector("#booking-fields");
const bookingConfirmation = document.querySelector("#booking-confirmation");

let currentClass;
let visibleSessions = [];
let previewFrame = 0;
let previewMode = "";
let hasRenderedClasses = false;

const revealObserver = typeof IntersectionObserver === "function"
  ? new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-revealed");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px 48px 0px" })
  : null;

function timePeriod(time) {
  const hour = Number(time.slice(0, 2));
  if (hour < 12) return "manana";
  if (hour < 18) return "tarde";
  return "noche";
}

function sessionKey(session) {
  return `${session.day}-${session.time}`;
}

function sessionLabel(session) {
  return `${weekdays[session.day]} · ${session.time} — ${levels[session.level]}`;
}

function getFilteredSessions(item, selection) {
  if (selection.goal && item.goal !== selection.goal) return [];
  return item.sessions.filter(session =>
    (!selection.level || selection.level === session.level)
    && (!selection.day || selection.day === session.day)
    && (!selection.period || selection.period === timePeriod(session.time)),
  );
}

function renderClasses() {
  const selection = Object.fromEntries(new FormData(filters));
  const results = classes
    .map(item => ({ item, sessions: getFilteredSessions(item, selection) }))
    .filter(result => result.sessions.length);
  const list = document.createDocumentFragment();

  for (const { item, sessions } of results) {
    const card = classTemplate.content.cloneNode(true);
    const cardImage = card.querySelector("img");
    card.querySelector(".class-card").dataset.goal = item.goal;
    const cardButton = card.querySelector(".class-link");
    const extraTimes = sessions.length > 1 ? ` · +${sessions.length - 1} horarios` : "";

    cardImage.addEventListener("error", () => cardImage.setAttribute("data-missing", ""));
    cardImage.src = item.image;
    card.querySelector(".class-category").textContent = item.category;
    card.querySelector("h3").textContent = item.name;
    card.querySelector(".class-description").textContent = item.short;
    card.querySelector(".class-schedule span:last-child").textContent = sessionLabel(sessions[0]) + extraTimes;
    cardButton.setAttribute("aria-label", `Ver clase: ${item.name}`);
    cardButton.addEventListener("click", () => openDetail(item, sessions));
    list.append(card);
  }

  for (const card of classResults.children) {
    revealObserver?.unobserve(card);
  }
  classResults.replaceChildren(list);
  for (const card of classResults.children) {
    if (hasRenderedClasses) {
      card.classList.add("is-revealed");
    } else {
      revealObserver?.observe(card);
    }
  }
  hasRenderedClasses = true;
  noResults.hidden = results.length > 0;
  resetFilters.disabled = Object.values(selection).every(value => !value);
  const sessionCount = results.reduce((total, result) => total + result.sessions.length, 0);
  const classSummary = results.length === 1 ? "1 clase" : `${results.length} clases`;
  const scheduleSummary = sessionCount === 1 ? "1 horario" : `${sessionCount} horarios`;
  resultsCount.textContent = `${classSummary} · ${scheduleSummary} en la agenda`;
}

function fillSchedule(select, sessions, preferredSession = "") {
  const options = sessions.map(session => new Option(sessionLabel(session), sessionKey(session)));
  select.replaceChildren(...options);
  if (sessions.some(session => sessionKey(session) === preferredSession)) {
    select.value = preferredSession;
  }
}

function renderIntensity(intensity) {
  const container = document.querySelector("#detail-intensity");
  const bars = Array.from({ length: 5 }, (_, index) => {
    const bar = document.createElement("span");
    bar.className = "intensity-bar";
    bar.classList.toggle("is-filled", index < intensity);
    bar.setAttribute("aria-hidden", "true");
    return bar;
  });
  const text = document.createElement("span");
  text.className = "intensity-text";
  text.textContent = `${intensity} de 5`;
  container.replaceChildren(...bars, text);
}

function showDetailLevel() {
  const selectedSession = visibleSessions.find(session => sessionKey(session) === detailSchedule.value);
  detailLevel.textContent = levels[selectedSession.level];
}

function openDetail(item, sessions) {
  currentClass = item;
  visibleSessions = sessions;
  stopPreview();
  detailMedia.dataset.goal = item.goal;
  detailMedia.style.setProperty("--poster", `url("${item.image}")`);
  document.querySelector("#detail-goal").textContent = item.category;
  document.querySelector("#detail-title").textContent = item.name;
  document.querySelector("#detail-description").textContent = item.description;
  document.querySelector("#detail-duration").textContent = `${item.duration} min`;
  renderIntensity(item.intensity);
  fillSchedule(detailSchedule, sessions);
  showDetailLevel();
  classDialog.showModal();
}

function setPreviewButton(playing) {
  const icon = document.createElement("span");
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = playing ? "■" : "▶";
  playPreview.replaceChildren(playing ? "Detener avance" : "Ver avance", icon);
  playPreview.classList.toggle("is-playing", playing);
}

function stopPreview() {
  cancelAnimationFrame(previewFrame);
  previewMode = "";
  if (detailVideo.hasAttribute("src")) {
    detailVideo.pause();
    detailVideo.removeAttribute("src");
    detailVideo.load();
  }
  detailVideo.hidden = true;
  previewStage.classList.remove("is-playing");
  previewStage.hidden = true;
  previewProgress.hidden = true;
  previewProgress.value = 0;
  setPreviewButton(false);
}

function playVisualPreview() {
  const item = currentClass;
  const frameLength = 2300;
  const start = performance.now();
  const total = item.preview.length * frameLength;
  let shownFrame = -1;

  previewMode = "visual";
  previewImage.src = item.image;
  previewStage.hidden = false;
  previewProgress.hidden = false;
  setPreviewButton(true);

  function advance(now) {
    const elapsed = now - start;
    if (elapsed >= total) {
      stopPreview();
      return;
    }

    const nextFrame = Math.floor(elapsed / frameLength);
    if (shownFrame !== nextFrame) {
      shownFrame = nextFrame;
      previewCaption.textContent = item.preview[nextFrame];
      previewStage.classList.remove("is-playing");
      void previewImage.offsetWidth;
      previewStage.classList.add("is-playing");
    }

    previewProgress.value = elapsed / total * 100;
    previewFrame = requestAnimationFrame(advance);
  }

  previewFrame = requestAnimationFrame(advance);
}

async function togglePreview() {
  if (previewMode) {
    stopPreview();
    return;
  }

  if (!currentClass.clip) {
    playVisualPreview();
    return;
  }

  previewMode = "video";
  detailVideo.setAttribute("aria-label", `Avance de ${currentClass.name}`);
  detailVideo.src = currentClass.clip;
  detailVideo.hidden = false;
  setPreviewButton(true);

  try {
    await detailVideo.play();
  } catch {
    if (previewMode === "video" && classDialog.open) {
      stopPreview();
      playVisualPreview();
    }
  }
}

function fillBookingSchedule(preferredSession = "") {
  const item = classes.find(entry => entry.id === bookingClass.value);
  fillSchedule(bookingSchedule, item.sessions, preferredSession);
}

function openBooking(item, preferredSession) {
  bookingForm.reset();
  bookingFields.hidden = false;
  bookingConfirmation.hidden = true;
  bookingDialog.setAttribute("aria-labelledby", "booking-title");
  bookingClass.value = item?.id ?? classes[0].id;
  fillBookingSchedule(preferredSession);
  bookingDialog.showModal();
}

function confirmBooking(event) {
  event.preventDefault();
  const name = bookingForm.elements.namedItem("name");
  if (!name.value.trim()) {
    name.setCustomValidity("Escribe tu nombre para continuar.");
    name.reportValidity();
    return;
  }

  const item = classes.find(entry => entry.id === bookingClass.value);
  const session = item.sessions.find(entry => sessionKey(entry) === bookingSchedule.value);
  document.querySelector("#confirmation-text").textContent =
    `${name.value.trim()}, elegiste ${item.name} para el ${weekdays[session.day].toLowerCase()} a las ${session.time}. Esta es una práctica de reserva para el portafolio.`;
  bookingFields.hidden = true;
  bookingConfirmation.hidden = false;
  bookingDialog.setAttribute("aria-labelledby", "confirmation-title");
  document.querySelector("#confirmation-title").focus();
}

bookingClass.replaceChildren(...classes.map(item => new Option(item.name, item.id)));
filters.addEventListener("change", renderClasses);
filters.addEventListener("submit", event => event.preventDefault());
filters.addEventListener("reset", () => {
  // The browser restores the form values after dispatching the reset event.
  window.setTimeout(renderClasses, 0);
});
noResults.querySelector("[data-reset]").addEventListener("click", () => {
  filters.reset();
  filters.elements.namedItem("goal").focus();
});
detailSchedule.addEventListener("change", showDetailLevel);
playPreview.addEventListener("click", togglePreview);
detailVideo.addEventListener("ended", stopPreview);
classDialog.addEventListener("close", stopPreview);
previewImage.addEventListener("error", () => previewImage.classList.add("image-unavailable"));
previewImage.addEventListener("load", () => previewImage.classList.remove("image-unavailable"));

document.querySelectorAll("[data-book]").forEach(button => {
  button.addEventListener("click", () => openBooking());
});
document.querySelector("#book-class").addEventListener("click", () => {
  const session = detailSchedule.value;
  classDialog.close();
  openBooking(currentClass, session);
});
bookingClass.addEventListener("change", () => fillBookingSchedule());
bookingForm.addEventListener("submit", confirmBooking);
bookingForm.elements.namedItem("name").addEventListener("input", event => event.target.setCustomValidity(""));
bookingDialog.addEventListener("close", () => {
  bookingForm.reset();
  document.querySelector("#confirmation-text").textContent = "";
});

document.querySelectorAll("dialog").forEach(dialog => {
  dialog.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => dialog.close());
  });
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
});

document.querySelectorAll(".section-heading, .first-cta, .trial-steps").forEach(section => {
  revealObserver?.observe(section);
});
renderClasses();
