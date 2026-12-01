(() => {
  const landscape = (color = 'dusk') => `<span class="tp-landscape tp-landscape--${color}"></span>`
  const slider = (name, value) => `
    <span class="tp-slider" style="--slider-value: ${value}%">
      <span>${name}</span><i></i>
    </span>`
  const phone = (color, className = '') => `
    <div class="tp-phone ${className}">
      <i></i>${landscape(color)}<b></b><b></b>
    </div>`
  const tracks = `
    <div class="tp-timeline">
      <div class="tp-track"><i></i><i></i><i></i></div>
      <div class="tp-track"><i></i><i></i></div>
      <span class="tp-playhead"></span>
    </div>`

  const previews = {
    photoshop: {
      title: 'Ajuste de color', accent: '#78b4ff', cursor: [21, 81, 64, 29, 86, 49],
      layout: `
        <div class="tp-layout tp-split">
          <div class="tp-canvas tp-correct-color">${landscape('dusk')}</div>
          <div class="tp-inspector">
            <strong>Ajustes</strong>
            ${slider('Luz', 68)}${slider('Calidez', 76)}${slider('Contraste', 42)}
            <span class="tp-gradient"></span>
          </div>
        </div>`,
    },
    illustrator: {
      title: 'Edición vectorial', accent: '#ffb275', cursor: [18, 76, 36, 43, 57, 33],
      layout: `
        <div class="tp-layout tp-split">
          <div class="tp-canvas tp-vector-canvas">
            <div class="tp-vector-select tp-result"><i></i><i></i><i></i><i></i></div>
            <div class="tp-vector-mark"><i></i><i></i><i></i></div>
          </div>
          <div class="tp-inspector tp-layers">
            <strong>Capas</strong><span><i></i>Trazo</span><span><i></i>Forma</span><span><i></i>Fondo</span>
            <div class="tp-swatches"><i></i><i></i><i></i></div>
          </div>
        </div>`,
    },
    canva: {
      title: 'Composición de un cartel', accent: '#73e3d6', cursor: [16, 61, 38, 27, 66, 58],
      layout: `
        <div class="tp-layout tp-split tp-split--reverse">
          <div class="tp-inspector tp-canva-assets">
            <strong>Recursos</strong>
            <div class="tp-mini-tiles"><i></i><i></i><i></i><i></i></div>
            <div class="tp-swatches"><i></i><i></i><i></i></div>
          </div>
          <div class="tp-canvas tp-poster-stage">
            <div class="tp-poster tp-place"><strong>Forma<br>y color</strong><i></i><b>Estudio visual</b></div>
          </div>
        </div>`,
    },
    figma: {
      title: 'Diseño de una pantalla', accent: '#c4a5ff', cursor: [16, 64, 48, 34, 65, 55],
      layout: `
        <div class="tp-layout tp-split tp-split--reverse">
          <div class="tp-inspector tp-layers">
            <strong>Componentes</strong><span><i></i>Menú</span><span><i></i>Tarjeta</span><span><i></i>Botón</span>
          </div>
          <div class="tp-canvas tp-figma-canvas">
            <div class="tp-page">
              <b></b><div class="tp-page-hero">${landscape('blue')}<span><i></i><i></i><i></i></span></div>
              <div class="tp-component-row tp-result"><i></i><i></i><i></i></div>
            </div>
          </div>
        </div>`,
    },
    'adobe-xd': {
      title: 'Conexión de pantallas', accent: '#ff9fd3', cursor: [23, 74, 37, 47, 72, 47],
      layout: `
        <div class="tp-layout tp-canvas tp-phone-canvas">
          ${phone('violet')}<i class="tp-connector"></i>${phone('mint', 'tp-result')}
        </div>`,
    },
    premiere: {
      title: 'Montaje en la línea de tiempo', accent: '#aa9aff', cursor: [19, 55, 32, 79, 62, 79],
      layout: `
        <div class="tp-layout tp-edit">
          <div class="tp-edit-monitor">
            <div class="tp-canvas tp-edit-wide">${landscape('violet')}</div>
            <div class="tp-inspector tp-layers">
              <strong>Clips</strong><span><i></i>Toma 01</span><span><i></i>Toma 02</span><span><i></i>Audio</span>
            </div>
          </div>
          ${tracks}
        </div>`,
    },
    capcut: {
      title: 'Subtítulos para video vertical', accent: '#77e6ef', cursor: [81, 73, 61, 26, 34, 56],
      layout: `
        <div class="tp-layout tp-edit tp-edit--vertical">
          <div class="tp-edit-monitor">
            <div class="tp-canvas tp-phone-canvas">
              <div class="tp-caption-phone">${phone('mint')}<span class="tp-response">En movimiento</span></div>
            </div>
            <div class="tp-inspector tp-layers">
              <strong>Subtítulos</strong><span><i></i>Estilo</span><span><i></i>Tiempo</span>
            </div>
          </div>
          ${tracks}
        </div>`,
    },
    firefly: {
      title: 'Generación de variantes', accent: '#ffac91', cursor: [27, 83, 48, 83, 73, 30],
      layout: `
        <div class="tp-layout tp-generate">
          <div class="tp-variants">
            ${landscape('violet')}<span class="tp-result">${landscape('dusk')}</span>
            ${landscape('sand')}${landscape('blue')}
          </div>
          <div class="tp-prompt"><span>Horizonte de niebla</span><b>Generar</b></div>
        </div>`,
    },
    runway: {
      title: 'Animación de una escena', accent: '#9ee9ba', cursor: [16, 73, 33, 37, 70, 36],
      layout: `
        <div class="tp-layout tp-generate">
          <div class="tp-storyboard">
            ${landscape('mint')}${landscape('blue')}<span class="tp-result">${landscape('violet')}</span>
          </div>
          <div class="tp-motion-track"><span>Movimiento</span><div><i></i><i></i><i></i></div></div>
        </div>`,
    },
    codex: {
      title: 'Edición de un componente', accent: '#96c4ff', cursor: [15, 38, 43, 32, 72, 65],
      layout: `
        <div class="tp-layout tp-split tp-split--reverse">
          <div class="tp-inspector tp-layers tp-files">
            <strong>Archivos</strong><span><i></i>index.html</span><span><i></i>estilos.css</span><span><i></i>app.js</span>
          </div>
          <div class="tp-code tp-canvas">
            <span><em>01</em><b>&lt;section</b> class="proyecto"&gt;</span>
            <span><em>02</em> &lt;h2&gt;Galería&lt;/h2&gt;</span>
            <span class="tp-insertion"><em>03</em> + tarjeta destacada</span>
            <span><em>04</em><b>&lt;/section&gt;</b></span>
          </div>
        </div>`,
    },
    claude: {
      title: 'Organización de ideas', accent: '#f7b090', cursor: [24, 43, 59, 24, 81, 80],
      layout: `
        <div class="tp-layout tp-chat">
          <div class="tp-chat-message">Ordenar las ideas de la propuesta</div>
          <div class="tp-outline tp-response"><strong>Dirección visual</strong><i></i><i></i><i></i></div>
          <div class="tp-prompt"><span>Continuar explorando</span><b>Enviar</b></div>
        </div>`,
    },
  }

  const motion = matchMedia('(prefers-reduced-motion: no-preference)')
  const visibleRatio = .6
  const viewport = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (entry.intersectionRatio < visibleRatio) continue
        if (motion.matches) entry.target.dataset.previewPlaying = ''
        observer.unobserve(entry.target)
      }
    }, { threshold: visibleRatio })
    : null

  window.renderPortfolioToolPreview = (container, toolId) => {
    const preview = Object.hasOwn(previews, toolId) ? previews[toolId] : null
    if (!container || !preview) return

    viewport?.unobserve(container)
    delete container.dataset.previewPlaying
    const coordinates = ['from-x', 'from-y', 'via-x', 'via-y', 'to-x', 'to-y']
    for (const [index, coordinate] of coordinates.entries()) {
      container.style.setProperty(`--tp-${coordinate}`, `${preview.cursor[index]}%`)
    }
    container.dataset.previewTool = toolId
    container.style.setProperty('--tp-accent', preview.accent)
    container.innerHTML = `
      <div class="tp-bar">
        <span class="tp-controls"><i></i><i></i><i></i></span>
        <span class="tp-title">${preview.title}</span>
      </div>
      <div class="tp-stage">
        ${preview.layout}
        <span class="tp-pulse"></span><span class="tp-cursor"></span>
      </div>`
    if (!motion.matches) return
    if (viewport) viewport.observe(container)
    else container.dataset.previewPlaying = ''
  }
})()
