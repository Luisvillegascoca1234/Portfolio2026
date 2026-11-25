(() => {
  const section = document.querySelector(".work-section");
  if (!section) return;

  const filters = section.querySelector(".work-filters");
  const entries = [...section.querySelectorAll(".work-entry")];
  const status = section.querySelector("[data-work-status]");
  const dialog = section.querySelector(".work-dialog");
  const title = dialog.querySelector("#work-dialog-title");
  const category = dialog.querySelector(".work-dialog-category");
  const media = dialog.querySelector(".work-dialog-media");
  const copy = dialog.querySelector(".work-dialog-copy");
  const motion = section.querySelector("#work-motion-player");
  let opener;
  let stopPlayback = () => {};

  filters.hidden = false;
  filters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-work-filter]");
    if (!button) return;

    const selected = button.dataset.workFilter;
    for (const filter of filters.querySelectorAll("button")) {
      filter.setAttribute("aria-pressed", String(filter === button));
    }
    for (const entry of entries) {
      entry.hidden = selected !== "all" && entry.dataset.workCategory !== selected;
    }

    const count = entries.filter((entry) => !entry.hidden).length;
    status.textContent = count === 1 ? "1 trabajo visible" : count + " trabajos visibles";
  });

  section.querySelector(".work-grid").addEventListener("click", (event) => {
    const button = event.target.closest(".work-card");
    if (!button || dialog.open) return;

    const entry = button.closest(".work-entry");
    opener = button;
    title.textContent = button.querySelector(".work-name").textContent;
    category.textContent = button.querySelector(".work-category").textContent;
    copy.replaceChildren(entry.querySelector(".work-detail").content.cloneNode(true));

    if (entry.dataset.workCategory === "video") {
      media.replaceChildren(motion.content.cloneNode(true));
      stopPlayback = createPlayer(media.querySelector(".work-player"));
    } else {
      const cover = button.querySelector(".work-cover").cloneNode(true);
      const image = cover.querySelector("img");
      if (image) image.alt = "Luz dorada y sombras diagonales en un pasillo de hormigón junto a una escalera";
      media.replaceChildren(cover);
    }
    dialog.showModal();
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener("close", () => {
    stopPlayback();
    stopPlayback = () => {};
    media.replaceChildren();
    copy.replaceChildren();
    if (opener && !opener.closest(".work-entry").hidden) opener.focus({ preventScroll: true });
  });

  function createPlayer(player) {
    const canvas = player.querySelector("canvas");
    const context = canvas.getContext("2d");
    const toggle = player.querySelector(".work-player-toggle");
    const progress = player.querySelector(".work-player-progress");
    const timeLabel = player.querySelector(".work-player-time");
    const duration = Number(progress.max);
    let position = 0;
    let requestedFrame = 0;
    let startAt = 0;

    if (!context) {
      toggle.disabled = true;
      progress.disabled = true;
      return () => {};
    }

    function draw() {
      drawMotionFrame(context, position, canvas.width, canvas.height);
      progress.value = String(position);
      const seconds = Math.floor(position);
      const elapsed = "0:0" + seconds + " / 0:0" + duration;
      if (timeLabel.textContent !== elapsed) {
        timeLabel.textContent = elapsed;
        progress.setAttribute("aria-valuetext", seconds + " de " + duration + " segundos");
      }
    }

    function stop() {
      cancelAnimationFrame(requestedFrame);
      requestedFrame = 0;
      toggle.textContent = position >= duration ? "Repetir" : "Reproducir";
    }

    function tick(timestamp) {
      if (!startAt) startAt = timestamp - position * 1000;
      position = Math.min((timestamp - startAt) / 1000, duration);
      draw();
      if (position >= duration) {
        stop();
        return;
      }
      requestedFrame = requestAnimationFrame(tick);
    }

    toggle.addEventListener("click", () => {
      if (requestedFrame) {
        stop();
        return;
      }
      if (position >= duration) position = 0;
      startAt = 0;
      toggle.textContent = "Pausar";
      requestedFrame = requestAnimationFrame(tick);
    });

    progress.addEventListener("input", () => {
      position = Number(progress.value);
      startAt = 0;
      if (position >= duration) stop();
      draw();
    });

    draw();
    return stop;
  }

  function drawMotionFrame(context, time, width, height) {
    const phase = time < 3 ? 0 : time < 6 ? 1 : 2;
    const stageTime = time - phase * 3;
    const fadeIn = Math.min(1, (stageTime + 0.28) * 2.6);
    const fadeOut = phase === 2 ? 1 : Math.min(1, (3 - stageTime) * 6);
    const opacity = fadeIn * fadeOut;
    const centerX = width * (0.57 + 0.06 * Math.sin(time * 0.9));
    const centerY = height * (0.51 + 0.06 * Math.cos(time * 0.8));
    const sky = context.createRadialGradient(centerX, centerY, 12, centerX, centerY, width * 0.64);
    sky.addColorStop(0, ["#373172", "#423077", "#173e57"][phase]);
    sky.addColorStop(0.48, "#1c1b3d");
    sky.addColorStop(1, "#0c1020");
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);

    context.lineWidth = 1;
    context.strokeStyle = "#bbc5ff17";
    context.beginPath();
    for (let x = 20; x < width; x += 57) {
      context.moveTo(x, 0);
      context.lineTo(x, height);
    }
    for (let y = 20; y < height; y += 57) {
      context.moveTo(0, y);
      context.lineTo(width, y);
    }
    context.stroke();

    context.save();
    context.globalCompositeOperation = "screen";
    for (let index = 0; index < 9; index += 1) {
      const pulse = 0.68 + 0.32 * Math.sin(index / 2.25 + time * 2.1);
      const start = time * 0.78 + index * 0.49;
      const orbitRadius = width * (0.21 + 0.017 * index);
      context.globalAlpha = 0.22 + pulse * 0.33;
      context.strokeStyle = index % 3 ? "#a084ff" : "#68ecff";
      context.shadowColor = context.strokeStyle;
      context.shadowBlur = 14;
      context.lineWidth = 1.2 + pulse * 1.5;
      context.beginPath();
      context.ellipse(centerX, centerY, orbitRadius, orbitRadius * (0.31 + index * 0.015),
        -0.56 + 0.25 * Math.sin(time * 0.55 + index * 0.31), start, start + 1.8 + pulse * 0.8);
      context.stroke();
    }
    context.restore();

    context.save();
    context.globalAlpha = opacity;
    context.fillStyle = "#a6f1ff";
    context.font = "600 17px monospace";
    context.fillText(["MOTION EDITORIAL", "ESTUDIO DE MOVIMIENTO", "MOTION EDITORIAL"][phase], 72, 91);
    const baseline = 276 + (1 - fadeIn) * 20;
    context.fillStyle = "#f0f2ff";
    context.font = "800 117px system-ui, sans-serif";
    context.fillText(["Pulso", "La luz", "Pulso"][phase], 63, baseline);
    context.fillStyle = "#c8b4ff";
    context.font = "italic 750 112px system-ui, sans-serif";
    context.fillText(["de luz", "se mueve", "de luz"][phase], 65, baseline + 102);
    context.restore();
  }
})();
