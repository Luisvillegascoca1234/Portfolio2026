"use strict";

const lots = {
  caranavi: {
    code: "CA 01",
    name: "Caranavi",
    origin: "Caranavi, La Paz",
    elevation: "1.550 m s. n. m.",
    process: "Lavado",
    variety: "Caturra",
    description: "Una taza de cuerpo medio y acidez cítrica. El cacao se abre paso con la naranja y termina con el dulzor de la panela.",
    notes: ["Cacao", "Naranja", "Panela"]
  },
  samaipata: {
    code: "CA 02",
    name: "Samaipata",
    origin: "Samaipata, Santa Cruz",
    elevation: "1.450 m s. n. m.",
    process: "Natural",
    variety: "Catuaí",
    description: "Una taza jugosa con aroma de frutos rojos. La ciruela madura aporta profundidad y la miel queda en el final.",
    notes: ["Frutos rojos", "Ciruela", "Miel"]
  },
  apolo: {
    code: "CA 03",
    name: "Apolo",
    origin: "Apolo, La Paz",
    elevation: "1.850 m s. n. m.",
    process: "Honey",
    variety: "Típica",
    description: "Una taza suave de acidez redonda. El durazno destaca al principio, con un final de caramelo y almendra tostada.",
    notes: ["Durazno", "Caramelo", "Almendra"]
  }
};

const recipes = {
  v60: {
    name: "V60",
    time: 180,
    dose: "18 g",
    water: "300 ml",
    temperature: "94 °C",
    grind: "Media",
    steps: [
      "Enjuaga el filtro con agua caliente. Desecha el agua y añade el café molido.",
      "Vierte 45 ml y espera 30 segundos para que el café libere gas.",
      "Vierte el resto en círculos, en dos tandas. Deja que el agua termine de pasar."
    ]
  },
  prensa: {
    name: "Prensa francesa",
    time: 240,
    dose: "24 g",
    water: "360 ml",
    temperature: "93 °C",
    grind: "Gruesa",
    steps: [
      "Pon el café molido en la prensa y vierte toda el agua.",
      "Mezcla suavemente, coloca la tapa y deja reposar cuatro minutos.",
      "Baja el émbolo sin forzar y sirve toda la infusión para evitar que siga extrayéndose."
    ]
  },
  aeropress: {
    name: "AeroPress",
    time: 120,
    dose: "16 g",
    water: "230 ml",
    temperature: "91 °C",
    grind: "Media-fina",
    steps: [
      "Enjuaga el filtro, enróscalo y pon la AeroPress sobre una taza resistente. Añade el café.",
      "Vierte el agua, remueve suavemente y coloca el émbolo. Espera 1 minuto y 30 segundos.",
      "Presiona de forma constante hasta completar los dos minutos."
    ]
  }
};

const byId = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function setList(list, items) {
  list.replaceChildren(...items.map((item) => {
    const entry = document.createElement("li");
    entry.textContent = item;
    return entry;
  }));
}

document.querySelectorAll(".optional-photo").forEach((photo) => {
  function hideUnavailablePhoto() {
    photo.classList.add("is-unavailable");
  }
  photo.addEventListener("error", hideUnavailablePhoto);
  if (photo.complete && !photo.naturalWidth) hideUnavailablePhoto();
});

const lotCards = [...document.querySelectorAll("[data-lot]")];
const lotDetail = document.querySelector(".lot-detail");
const lotHeading = byId("lot-name");
const lotStory = lotHeading.parentElement;
let selectedLotKey = null;
let lotSwap = null;

reducedMotion.addEventListener("change", (event) => {
  if (event.matches) lotSwap?.cancel();
});
const qrCanvas = byId("lot-qr");
const qrDialog = byId("qr-dialog");
const qrOpenLink = byId("qr-open-link");
const localPreview = location.protocol === "file:" || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

function getLotUrl(lotKey) {
  const url = new URL(location.href);
  url.search = "";
  url.hash = "lote-" + lotKey;
  return url;
}

function drawLotQr(url) {
  qrCanvas.hidden = true;
  if (typeof qrcode !== "function") return;

  try {
    const symbol = qrcode(0, "M");
    symbol.addData(url.href, "Byte");
    symbol.make();

    const modules = symbol.getModuleCount();
    const quietZone = 4;
    const pixelsPerModule = 4;
    const size = (modules + quietZone * 2) * pixelsPerModule;
    qrCanvas.width = size;
    qrCanvas.height = size;

    const context = qrCanvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, size, size);
    context.fillStyle = "#161910";

    for (let row = 0; row < modules; row += 1) {
      for (let column = 0; column < modules; column += 1) {
        if (!symbol.isDark(row, column)) continue;
        const x = (column + quietZone) * pixelsPerModule;
        const y = (row + quietZone) * pixelsPerModule;
        context.fillRect(x, y, pixelsPerModule, pixelsPerModule);
      }
    }

    qrCanvas.hidden = false;
  } catch {
    byId("qr-hint").textContent = "Puedes abrir la ficha desde el enlace.";
  }
}

function renderLot(lotKey) {
  const lot = lots[lotKey];
  const url = getLotUrl(lotKey);

  lotDetail.id = "lote-" + lotKey;
  lotHeading.textContent = lot.name;
  byId("lot-code").textContent = "Ficha de lote · " + lot.code;
  byId("lot-description").textContent = lot.description;
  byId("lot-origin").textContent = lot.origin;
  byId("lot-elevation").textContent = lot.elevation;
  byId("lot-process").textContent = lot.process;
  byId("lot-variety").textContent = lot.variety;
  setList(byId("lot-notes"), lot.notes);

  for (const card of lotCards) {
    if (card.dataset.lot === lotKey) {
      card.setAttribute("aria-current", "true");
    } else {
      card.removeAttribute("aria-current");
    }
  }

  qrCanvas.setAttribute("aria-label", "Código QR de la ficha de " + lot.name);
  byId("qr-hint").textContent = localPreview
    ? "Vista local. Puedes probar la ficha en este navegador."
    : "Escanéalo para abrir esta ficha desde tu teléfono.";
  byId("qr-dialog-text").textContent = localPreview
    ? "En esta vista local puedes abrir el destino aquí. Al publicar el sitio, el código se generará con la dirección pública."
    : "El código apunta a la ficha de este café. Puedes probar el mismo enlace desde aquí.";
  byId("qr-dialog-lot").textContent = lot.code + " · " + lot.name;
  byId("qr-dialog-path").textContent = localPreview ? url.hash : url.href;
  qrOpenLink.href = url.hash;
  drawLotQr(url);

  if (selectedLotKey && lotKey !== selectedLotKey && !reducedMotion.matches) {
    lotSwap?.cancel();
    lotSwap = lotStory.animate(
      [{ opacity: .72, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }],
      { duration: 340, easing: "cubic-bezier(.2, .75, .25, 1)" }
    );
  }
  selectedLotKey = lotKey;
}

function followLotHash(focusHeading) {
  const lotKey = location.hash.slice("#lote-".length);
  if (!location.hash.startsWith("#lote-") || !Object.hasOwn(lots, lotKey)) return false;

  renderLot(lotKey);
  lotDetail.classList.add("is-revealed");
  lotDetail.scrollIntoView({ block: "start" });
  if (focusHeading) lotHeading.focus({ preventScroll: true });
  return true;
}

if (!followLotHash(false)) renderLot("caranavi");
window.addEventListener("hashchange", () => followLotHash(true));
for (const card of lotCards) {
  card.addEventListener("click", (event) => {
    if (card.hash !== location.hash || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    followLotHash(true);
  });
}

byId("preview-qr").addEventListener("click", () => qrDialog.showModal());
qrOpenLink.addEventListener("click", (event) => {
  event.preventDefault();
  qrDialog.close();
  if (qrOpenLink.hash === location.hash) {
    followLotHash(true);
  } else {
    location.hash = qrOpenLink.hash;
  }
});

const timerTime = byId("timer-time");
const timerCounter = byId("timer-counter");
const timerDial = timerCounter.parentElement;
const timerPanel = timerDial.parentElement;
const timerStatus = byId("timer-status");
const toggleTimer = byId("toggle-timer");
let duration = recipes.v60.time * 1000;
let remaining = duration;
let deadline = 0;
let tickHandle = null;

function updateClock() {
  const totalSeconds = Math.ceil(remaining / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const clockTime = String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");

  if (timerTime.textContent !== clockTime) {
    timerTime.textContent = clockTime;
    timerCounter.setAttribute("aria-label", minutes + (minutes === 1 ? " minuto" : " minutos") + " y " + seconds + (seconds === 1 ? " segundo" : " segundos"));
  }
  const visualRemaining = reducedMotion.matches ? totalSeconds * 1000 : remaining;
  timerDial.style.setProperty("--progress", (1 - visualRemaining / duration) * 360 + "deg");
}

function stopClock() {
  window.clearInterval(tickHandle);
  tickHandle = null;
}

function resetClock(message) {
  stopClock();
  remaining = duration;
  toggleTimer.textContent = "Empezar";
  timerPanel.dataset.state = "ready";
  timerStatus.textContent = message;
  updateClock();
}

function tick() {
  remaining = Math.max(0, deadline - performance.now());
  updateClock();
  if (remaining === 0) {
    stopClock();
    toggleTimer.textContent = "Repetir";
    timerPanel.dataset.state = "complete";
    timerStatus.textContent = "Tiempo cumplido.";
  }
}

function toggleClock() {
  if (tickHandle !== null) {
    tick();
    if (remaining > 0) {
      stopClock();
      toggleTimer.textContent = "Reanudar";
      timerPanel.dataset.state = "paused";
      timerStatus.textContent = "Temporizador en pausa.";
    }
    return;
  }

  if (remaining === 0) remaining = duration;
  deadline = performance.now() + remaining;
  tickHandle = window.setInterval(tick, 100);
  toggleTimer.textContent = "Pausar";
  timerPanel.dataset.state = "running";
  timerStatus.textContent = "Temporizador en marcha.";
  updateClock();
}

function renderRecipe(method) {
  const recipe = recipes[method];
  byId("brew-dose").textContent = recipe.dose;
  byId("brew-water").textContent = recipe.water;
  byId("brew-temp").textContent = recipe.temperature;
  byId("brew-grind").textContent = recipe.grind;
  byId("timer-method").textContent = recipe.name;
  setList(byId("brew-steps"), recipe.steps);
  duration = recipe.time * 1000;
  resetClock("Listo para preparar " + recipe.name + ".");
}

document.querySelector(".method-options").addEventListener("change", (event) => {
  if (event.target.name === "method") renderRecipe(event.target.value);
});
toggleTimer.addEventListener("click", toggleClock);
byId("reset-timer").addEventListener("click", () => resetClock("Temporizador reiniciado."));
window.addEventListener("pageshow", () => {
  const selected = document.querySelector('input[name="method"]:checked');
  if (byId("timer-method").textContent !== recipes[selected.value].name) {
    renderRecipe(selected.value);
  }
});


function watchSectionEntrances() {
  if (reducedMotion.matches || !("IntersectionObserver" in window)) return;

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-revealed");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -4% 0px", threshold: .1 });

  for (const section of document.querySelectorAll("[data-reveal]:not(.is-revealed)")) {
    observer.observe(section);
  }

  document.addEventListener("focusin", (event) => {
    const section = event.target.closest("[data-reveal]");
    if (!section) return;
    section.classList.add("is-revealed");
    observer.unobserve(section);
  });
  document.documentElement.classList.add("reveal-observing");
}

watchSectionEntrances();
