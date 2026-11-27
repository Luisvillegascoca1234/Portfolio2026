"use strict";

const filterButtons = document.querySelectorAll("[data-filter]");
const lookCards = Array.from(document.querySelectorAll("[data-category]"));
const catalogStatus = document.querySelector("#catalog-status");
const prefersMotion = window.matchMedia("(prefers-reduced-motion: no-preference)");

if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      if (prefersMotion.matches) target.classList.add("reveal-in");
      observer.unobserve(target);
    });
  }, { rootMargin: "0px 0px -5% 0px", threshold: 0.12 });

  document.querySelectorAll("[data-reveal]").forEach((element) => revealObserver.observe(element));
}

function animateFilteredCards(previousBoxes) {
  lookCards.forEach((card, index) => {
    card.getAnimations().forEach((animation) => animation.cancel());
    if (card.hidden) return;

    const previous = previousBoxes[index];
    const current = card.getBoundingClientRect();
    if (previous && previous.left === current.left && previous.top === current.top) return;

    const x = previous ? Math.sign(previous.left - current.left) * 16 : 0;
    const y = previous ? Math.sign(previous.top - current.top) * 12 : 8;
    card.animate([
      { transform: `translate(${x}px, ${y}px)`, opacity: 0.72 },
      { transform: "translate(0, 0)", opacity: 1 },
    ], { duration: 260, easing: "ease-out" });
  });
}

prefersMotion.addEventListener("change", () => {
  if (!prefersMotion.matches) {
    lookCards.forEach((card) => card.getAnimations().forEach((animation) => animation.cancel()));
  }
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-pressed") === "true") return;

    const previousBoxes = prefersMotion.matches && typeof Element.prototype.animate === "function"
      ? lookCards.map((card) => card.hidden ? null : card.getBoundingClientRect())
      : null;

    filterButtons.forEach((filter) => {
      filter.setAttribute("aria-pressed", String(filter === button));
    });

    let visibleCount = 0;
    lookCards.forEach((card) => {
      card.hidden = button.dataset.filter !== "all" && button.dataset.filter !== card.dataset.category;
      if (!card.hidden) visibleCount++;
    });
    catalogStatus.textContent = visibleCount === 1 ? "1 estilo disponible" : `${visibleCount} estilos disponibles`;
    if (previousBoxes) animateFilteredCards(previousBoxes);
  });
});

const comparison = document.querySelector("#comparison");
const split = document.querySelector("#split");

split.addEventListener("input", () => {
  const visibleBefore = Number(split.value);
  comparison.style.setProperty("--split", `${visibleBefore}%`);
  split.setAttribute("aria-valuetext", `Antes ${visibleBefore} %, después ${100 - visibleBefore} %`);
});

const services = {
  shag: { name: "Shag en capas", price: 150, duration: 60, stylists: ["julia", "lucia"] },
  bob: { name: "Bob escultórico", price: 160, duration: 60, stylists: ["julia", "mara"] },
  cobre: { name: "Cobre tostado", price: 350, duration: 120, stylists: ["mara", "lucia"] },
};
const stylists = {
  julia: { name: "Julia", offDay: 6, holds: [720, 960] },
  lucia: { name: "Lucía", offDay: 2, holds: [660, 900] },
  mara: { name: "Mara", offDay: 3, holds: [780, 1020] },
};
const form = document.querySelector("#booking-form");
const serviceInput = document.querySelector("#service");
const stylistInput = document.querySelector("#stylist");
const dateInput = document.querySelector("#date");
const slots = document.querySelector("#slots");
const slotMessage = document.querySelector("#slot-message");
const total = document.querySelector("#total");
const confirmation = document.querySelector("#confirmation");
const confirmationTitle = document.querySelector("#confirmation-title");
const confirmationDetails = document.querySelector("#confirmation-details");
const confirmButton = document.querySelector("#confirm");
const reservations = [];
const dateFormatter = new Intl.DateTimeFormat("es-BO", { dateStyle: "full" });

function formatDateInput(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function formatTime(minutes) {
  const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
  const minute = String(minutes % 60).padStart(2, "0");
  return `${hour}:${minute}`;
}

function renderStylists() {
  const selected = stylistInput.value;
  const service = services[serviceInput.value];
  const options = service.stylists.map((id) => new Option(stylists[id].name, id));
  stylistInput.replaceChildren(...options);
  if (service.stylists.includes(selected)) stylistInput.value = selected;
  total.value = `Bs ${service.price} · ${service.duration} min`;
}

function getAvailability() {
  if (!dateInput.value || !dateInput.validity.valid) {
    return { times: [], message: "Elige una fecha dentro de los próximos 30 días." };
  }

  const date = new Date(`${dateInput.value}T12:00:00`);
  const day = date.getDay();
  if (day < 2) return { times: [], message: "El estudio abre de martes a sábado. Elige otra fecha." };

  const stylist = stylists[stylistInput.value];
  if (day === stylist.offDay) {
    return { times: [], message: `${stylist.name} no atiende ese día. Elige otra fecha o estilista.` };
  }

  const duration = services[serviceInput.value].duration;
  const holds = stylist.holds.map((start) => ({ start, end: start + 60 }));
  const booked = reservations.filter((reservation) =>
    reservation.date === dateInput.value && reservation.stylist === stylistInput.value
  );
  const occupied = holds.concat(booked);
  const times = [];

  for (let start = 600; start + duration <= 1140; start += 60) {
    const end = start + duration;
    if (!occupied.some((hold) => start < hold.end && end > hold.start)) times.push(start);
  }

  return { times, message: times.length ? "" : "Se ocuparon los horarios de ese día. Elige otra fecha." };
}

function renderTimes() {
  const { times, message } = getAvailability();
  const options = times.map((time) => {
    const option = document.createElement("label");
    option.className = "time-choice";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "hora";
    radio.value = time;
    radio.required = true;

    const label = document.createElement("span");
    label.textContent = formatTime(time);
    option.append(radio, label);
    return option;
  });
  slots.replaceChildren(...options);
  slotMessage.textContent = message;
  confirmButton.disabled = options.length === 0;
}

function updateService() {
  renderStylists();
  renderTimes();
}

function showForm() {
  confirmation.hidden = true;
  form.hidden = false;
  renderTimes();
}

const minimumDate = new Date();
minimumDate.setDate(minimumDate.getDate() + 1);
const maximumDate = new Date();
maximumDate.setDate(maximumDate.getDate() + 30);
dateInput.min = formatDateInput(minimumDate);
dateInput.max = formatDateInput(maximumDate);

const firstOpenDate = new Date(minimumDate);
while (firstOpenDate.getDay() < 2 || firstOpenDate.getDay() === stylists.julia.offDay) {
  firstOpenDate.setDate(firstOpenDate.getDate() + 1);
}
dateInput.value = formatDateInput(firstOpenDate);
updateService();

serviceInput.addEventListener("change", updateService);
stylistInput.addEventListener("change", renderTimes);
dateInput.addEventListener("input", renderTimes);
document.querySelector("#book-again").addEventListener("click", () => {
  showForm();
  serviceInput.focus();
});

document.querySelectorAll("[data-service]").forEach((link) => {
  link.addEventListener("click", () => {
    if (confirmation.hidden && serviceInput.value === link.dataset.service) return;
    serviceInput.value = link.dataset.service;
    confirmation.hidden = true;
    form.hidden = false;
    updateService();
  });
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const selected = form.querySelector("input[name='hora']:checked");
  const start = selected ? Number(selected.value) : NaN;
  if (!getAvailability().times.includes(start)) {
    renderTimes();
    slotMessage.textContent = "Elige un horario disponible para continuar.";
    slots.querySelector("input")?.focus();
    return;
  }

  const service = services[serviceInput.value];
  reservations.push({
    date: dateInput.value,
    stylist: stylistInput.value,
    start,
    end: start + service.duration,
  });

  const date = new Date(`${dateInput.value}T12:00:00`);
  const details = [
    ["Servicio", service.name],
    ["Estilista", stylists[stylistInput.value].name],
    ["Fecha", dateFormatter.format(date)],
    ["Horario", `${formatTime(start)} – ${formatTime(start + service.duration)}`],
    ["Total", `Bs ${service.price} · ${service.duration} min`],
  ];
  confirmationDetails.replaceChildren(...details.flatMap(([label, value]) => {
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = label;
    description.textContent = value;
    return [term, description];
  }));

  form.hidden = true;
  confirmation.hidden = false;
  confirmationTitle.focus();
});
