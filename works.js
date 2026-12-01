(() => {
  const section = document.querySelector(".work-section");
  if (!section) return;

  const filters = section.querySelector(".work-filters");
  const grid = section.querySelector(".work-grid");
  const demos = [...grid.querySelectorAll(".work-entry")];
  const intro = section.querySelector(".work-intro");
  const status = section.querySelector("[data-work-status]");
  const dialog = section.querySelector(".work-dialog");
  const fiction = dialog.querySelector(".work-fiction");
  const title = dialog.querySelector("#work-dialog-title");
  const category = dialog.querySelector(".work-dialog-category");
  const media = dialog.querySelector(".work-dialog-media");
  const copy = dialog.querySelector(".work-dialog-copy");
  const motion = section.querySelector("#work-motion-player");
  const categories = {
    grafico: "Diseño gráfico",
    web: "Diseño web",
    foto: "Fotografías",
    video: "Videos",
  };
  const published = new WeakMap();
  const featuredByCategory = new Map();
  const empty = element("p", "work-empty");
  empty.hidden = true;
  grid.after(empty);

  let entries = demos;
  let opener;
  let stopPlayback = () => {};

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function galleryImage(src, alt, className) {
    const image = element("img", className);
    image.alt = alt;
    image.decoding = "async";
    image.src = src;
    return image;
  }

  function projectLink(work, className) {
    const demo = work.demo === true;
    const link = element("a", className, demo ? "Abrir demo" : work.tiktokId ? "Ver en TikTok" : "Ver proyecto");
    const arrow = element("span", null, "↗");
    arrow.setAttribute("aria-hidden", "true");
    link.append(arrow);
    link.href = work.link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    if (demo) link.setAttribute("aria-label", `Abrir demo de ${work.title} en una pestaña nueva`);
    if (work.tiktokId) link.setAttribute("aria-label", `Ver en TikTok el video ${work.title} (abre en una pestaña nueva)`);
    return link;
  }

  function createPublishedEntry(work) {
    const entry = element("article", "work-entry");
    entry.dataset.workCategory = work.category;
    entry.dataset.workId = work.id;
    const linkedDemo = work.demo === true && Boolean(work.link);
    const linkedTikTok = Boolean(work.tiktokId);

    const button = element("button", "work-card");
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    if (linkedDemo) button.setAttribute("aria-label", `Ver detalles de ${work.title}`);
    if (linkedTikTok) button.setAttribute("aria-label", `Ver video de ${work.title}`);

    const cover = element("span", "work-cover work-cover--upload");
    cover.setAttribute("aria-hidden", "true");
    if (linkedTikTok) cover.classList.add("work-cover--tiktok");
    if (work.image) {
      const image = galleryImage(work.image, "");
      image.loading = "lazy";
      if (linkedTikTok) {
        const backdrop = image.cloneNode();
        backdrop.className = "work-tiktok-backdrop";
        cover.append(backdrop);
      }
      cover.append(image);
    }
    if (work.video || linkedTikTok) {
      const play = element("span", "work-motion-play");
      play.append(element("span"));
      cover.append(play);
    }

    const info = element("span", "work-card-info");
    const caption = element("span");
    caption.append(
      element("span", "work-category", categories[work.category]),
      element("strong", "work-name", work.title),
    );
    const arrow = element("span", "work-arrow", linkedDemo ? "+" : "↗");
    arrow.setAttribute("aria-hidden", "true");
    info.append(caption, arrow);
    button.append(cover, info);
    entry.append(button);
    if (linkedDemo) {
      entry.classList.add("work-entry--demo");
      entry.append(projectLink(work, "work-demo-link"));
    } else if (linkedTikTok) {
      entry.classList.add("work-entry--tiktok");
      entry.append(projectLink(work, "work-tiktok-link"));
    }
    published.set(entry, work);
    return entry;
  }

  function applyFilter(selected, announce) {
    grid.dataset.currentFilter = selected;
    for (const filter of filters.querySelectorAll("button")) {
      filter.setAttribute("aria-pressed", String(filter.dataset.workFilter === selected));
    }

    const categoryFeature = featuredByCategory.get(selected);
    const categorySecond = categoryFeature && entries.find((entry) => (
      entry.dataset.workCategory === selected && entry !== categoryFeature
    ));
    let count = 0;
    for (const entry of entries) {
      const category = entry.dataset.workCategory;
      const visible = selected === "all"
        || (selected === "featured" && featuredByCategory.get(category) === entry)
        || entry === categoryFeature
        || entry === categorySecond;
      entry.hidden = !visible;
      if (visible) count += 1;
    }

    empty.hidden = count > 0;
    empty.textContent = selected === "all" || selected === "featured"
      ? "Aún no hay trabajos publicados."
      : "Aún no hay trabajos de esta categoría.";
    if (announce) status.textContent = count === 1 ? "1 trabajo visible" : count + " trabajos visibles";
  }

  function loadGallery(content) {
    const showDemos = content?.showDemos !== false;
    const newEntries = (content?.works ?? []).filter((work) => work.visible).map(createPublishedEntry);

    if (!showDemos) {
      for (const demo of demos) demo.remove();
      intro.hidden = true;
    } else if (newEntries.length) {
      intro.textContent = "La selección incluye ejercicios ficticios identificados en sus fichas.";
    }

    grid.prepend(...newEntries);
    entries = [...newEntries, ...(showDemos ? demos : [])];
    for (const entry of entries) {
      const category = entry.dataset.workCategory;
      const selected = featuredByCategory.get(category);
      if (!selected || (!published.get(selected)?.featured && published.get(entry)?.featured)) {
        featuredByCategory.set(category, entry);
      }
    }
    applyFilter("featured", false);
    filters.hidden = entries.length === 0;
    section.classList.remove("work-pending");
  }

  if (window.portfolioContent) section.classList.add("work-pending");
  Promise.resolve(window.portfolioContent).then(loadGallery, () => loadGallery(null));

  filters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-work-filter]");
    if (button) applyFilter(button.dataset.workFilter, true);
  });

  function showPublishedWork(work) {
    copy.replaceChildren();
    if (work.description) copy.append(element("p", "work-dialog-text", work.description));
    if (work.link) copy.append(projectLink(work, "work-dialog-link"));

    media.hidden = !work.image && !work.video && !work.tiktokId;
    if (work.video) {
      const video = element("video", "work-dialog-upload");
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.setAttribute("aria-label", work.title);
      if (work.image) video.poster = work.image;
      video.src = work.video;
      video.textContent = "El navegador no puede reproducir este video.";
      media.replaceChildren(video);
      stopPlayback = () => video.pause();
    } else if (work.tiktokId) {
      const player = element("iframe", "work-tiktok-player");
      player.title = `TikTok de ${work.title}`;
      player.allow = "fullscreen";
      player.src = `https://www.tiktok.com/player/v1/${work.tiktokId}?rel=0`;
      media.replaceChildren(player);
    } else if (work.image) {
      const image = galleryImage(work.image, work.imageAlt || work.title, "work-dialog-upload");
      media.replaceChildren(image);
    }
  }

  grid.addEventListener("click", (event) => {
    const button = event.target.closest(".work-card");
    if (!button || dialog.open) return;

    const entry = button.closest(".work-entry");
    const work = published.get(entry);
    opener = button;
    stopPlayback();
    stopPlayback = () => {};
    media.replaceChildren();
    media.hidden = false;
    fiction.hidden = Boolean(work && !(work.demo === true && work.link));
    title.textContent = button.querySelector(".work-name").textContent;
    category.textContent = button.querySelector(".work-category").textContent;

    if (work) {
      showPublishedWork(work);
    } else {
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
    }
    dialog.showModal();
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener("close", () => {
    if (dialog.open) return;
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
