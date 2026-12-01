(() => {
  const section = document.querySelector('#herramientas')
  if (!section) return

  const trigger = section.querySelector('[data-open-tools]')
  const currentName = section.querySelector('[data-tool-current]')
  const currentCategory = section.querySelector('[data-tool-category]')
  const currentDetail = section.querySelector('[data-tool-detail]')
  const currentLogo = section.querySelector('[data-tool-logo]')
  const preview = section.querySelector('[data-tool-preview]')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const dialog = document.querySelector('#tools-dialog')
  const search = dialog.querySelector('#tool-search')
  const results = dialog.querySelector('#tool-results')
  const status = dialog.querySelector('#tool-status')
  const normalize = (text) => text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
  const tools = [...section.querySelectorAll('[data-tool]')].map((button) => {
    const name = button.querySelector('[data-tool-title]').textContent.trim()
    const category = button.closest('[data-tool-group]').querySelector('[data-tool-group-title]').textContent.trim()
    const detail = button.dataset.detail
    const logo = button.querySelector('.tool-logo').getAttribute('src')
    return { button, name, category, detail, logo, keywords: normalize(`${name} ${category} ${detail}`) }
  })
  let logoAnimation

  function animateLogo() {
    logoAnimation?.cancel()
    if (reducedMotion.matches) return

    logoAnimation = currentLogo.animate([
      { opacity: 0, transform: 'translateY(8px) scale(.76) rotate(-7deg)', boxShadow: '0 0 0 transparent' },
      { opacity: 1, transform: 'translateY(0) scale(1.07) rotate(2deg)', boxShadow: '0 0 22px var(--cyan)', offset: .62 },
      { opacity: 1, transform: 'none', boxShadow: '0 0 0 transparent' }
    ], { duration: 460, easing: 'cubic-bezier(.2,.7,.3,1)' })
  }

  function selectTool(selected) {
    for (const tool of tools) tool.button.setAttribute('aria-pressed', String(tool === selected))
    currentName.textContent = selected.name
    currentCategory.textContent = selected.category
    currentDetail.textContent = selected.detail
    if (currentLogo.getAttribute('src') !== selected.logo) {
      logoAnimation?.cancel()
      currentLogo.src = selected.logo
    }
    if (preview) window.renderPortfolioToolPreview?.(preview, selected.button.dataset.tool)
  }

  function renderResults() {
    const query = normalize(search.value.trim())
    const matches = tools.filter((tool) => tool.keywords.includes(query))
    results.replaceChildren(...matches.map((tool) => {
      const item = document.createElement('li')
      const option = document.createElement('button')
      option.type = 'button'
      option.textContent = tool.name
      option.addEventListener('click', () => {
        selectTool(tool)
        dialog.close('tool')
        tool.button.focus()
      })
      item.append(option)
      return item
    }))

    const count = matches.length
    status.textContent = count === 0 ? 'No se encontraron herramientas.' : `${count} ${count === 1 ? 'herramienta' : 'herramientas'}.`
  }

  let opener

  function openTools() {
    if (dialog.open) {
      search.focus()
      return
    }
    opener = document.activeElement
    search.value = ''
    renderResults()
    dialog.returnValue = ''
    dialog.showModal()
    search.focus()
  }

  currentLogo.addEventListener('load', animateLogo)
  if (currentLogo.complete && currentLogo.naturalWidth) animateLogo()
  const initialTool = tools.find((tool) => tool.button.getAttribute('aria-pressed') === 'true') ?? tools[0]
  if (initialTool) selectTool(initialTool)
  for (const tool of tools) tool.button.addEventListener('click', () => selectTool(tool))
  trigger.addEventListener('click', openTools)
  search.addEventListener('input', renderResults)
  document.addEventListener('keydown', (event) => {
    const shortcut = (event.ctrlKey || event.metaKey) && !event.altKey && !event.isComposing && event.key.toLowerCase() === 'k'
    if (!shortcut || document.querySelector('dialog[open]:not(#tools-dialog)')) return
    event.preventDefault()
    openTools()
  })

  dialog.addEventListener('keydown', (event) => {
    if (event.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      dialog.close()
      return
    }

    const options = [...results.querySelectorAll('button')]
    const index = options.indexOf(document.activeElement)
    if (!options.length || (event.target !== search && index < 0)) return

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = event.key === 'ArrowDown'
        ? (index + 1) % options.length
        : index <= 0 ? options.length - 1 : index - 1
      options[next].focus()
    } else if (event.key === 'Enter' && event.target === search) {
      event.preventDefault()
      options[0].click()
    }
  })

  dialog.addEventListener('close', () => {
    if (!dialog.open && dialog.returnValue !== 'tool') opener?.focus({ preventScroll: true })
  })

  trigger.hidden = false
})()
