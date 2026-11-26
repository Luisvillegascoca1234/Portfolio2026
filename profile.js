(() => {
  const resume = document.querySelector('#curriculum')
  const career = document.querySelector('#trayectoria')
  const history = career?.querySelector('.history')
  if (!resume && !history) return

  const printButton = resume?.querySelector('#imprimir') ?? document.querySelector('#imprimir')
  const portrait = resume?.querySelector('#retrato')
  const careerLinks = [...document.querySelectorAll('a[href="#trayectoria"]')]
  let renderedProfile
  let renderedExperience

  function element(tag, value, className) {
    const node = document.createElement(tag)
    if (value) node.textContent = value
    if (className) node.className = className
    return node
  }

  function syncText(node, value) {
    node.textContent = value
    node.hidden = !value
  }

  function emailHref(value) {
    const parts = value.match(/^([a-z0-9.!#$%&'*+/=?^_{}|~-]+)@([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+)$/i)
    if (!parts || /^\.|\.$|\.\./.test(parts[1])) return ''
    return 'mailto:' + encodeURIComponent(parts[1]) + '@' + parts[2]
  }

  function phoneHref(value) {
    const dial = value.replace(/[ ().\u00a0-]/g, '')
    return /^\+?[0-9]{7,15}$/.test(dial) ? 'tel:' + dial : ''
  }

  function contactRow(value, href) {
    if (!href) return element('li', value)

    const item = element('li')
    const link = element('a', value)
    link.href = href
    item.append(link)
    return item
  }

  function syncContact(profile) {
    const contact = resume.querySelector('.contact')
    const rows = []
    if (profile.email) rows.push(contactRow(profile.email, emailHref(profile.email)))
    if (profile.phone) rows.push(contactRow(profile.phone, phoneHref(profile.phone)))
    const locationIncluded = profile.address.toLocaleLowerCase().includes(profile.location.toLocaleLowerCase())
    const fullAddress = [profile.address, locationIncluded ? '' : profile.location].filter(Boolean).join(', ')
    if (fullAddress) rows.push(contactRow(fullAddress))
    contact.replaceChildren(...rows)
    contact.hidden = rows.length === 0
  }

  function listEntry(entry) {
    const item = element('li')
    item.append(element('h3', entry.title))
    if (entry.details) item.append(element('p', entry.details))
    return item
  }

  function experienceEntry(entry) {
    const item = element('li')
    item.append(element('h3', entry.role))
    if (entry.organization || entry.period) {
      const meta = element('p', entry.organization, 'entry-meta')
      if (entry.period) meta.append(element('span', entry.period))
      item.append(meta)
    }
    if (entry.description) item.append(element('p', entry.description, 'entry-description'))
    return item
  }

  function skillEntry(entry) {
    const item = element('div')
    item.append(element('dt', entry.name), element('dd', entry.details))
    return item
  }

  function syncSection(id, listSelector, entries, createEntry) {
    const section = resume.querySelector('[aria-labelledby="' + id + '"]')
    section.querySelector(listSelector).replaceChildren(...entries.map(createEntry))
    section.hidden = entries.length === 0
  }

  function renderResume(profile) {
    syncText(resume.querySelector('h1'), profile.name)
    syncText(resume.querySelector('.role'), profile.headline)
    document.title = 'Currículum · ' + profile.name

    const areas = resume.querySelector('.qualification')
    areas.replaceChildren(...profile.areas.map((area) => element('li', area)))
    areas.hidden = profile.areas.length === 0
    syncContact(profile)

    if (portrait) {
      portrait.alt = 'Retrato de ' + profile.name
      const initials = profile.name.split(/\s+/u).map((part) => [...part][0])
      portrait.previousElementSibling.textContent = [initials[0], initials.length > 1 ? initials.at(-1) : ''].join('').toUpperCase()
    }

    const summary = resume.querySelector('.profile')
    syncText(summary.querySelector('p'), profile.summary)
    summary.hidden = !profile.summary

    syncSection('experiencia', '.work', profile.experience, experienceEntry)
    syncSection('cursos', '.courses', profile.courses, listEntry)
    syncSection('formacion', '.entries', profile.education, listEntry)
    syncSection('habilidades', '.skills', profile.skills, skillEntry)

    const sheet = resume.querySelector('.sheet')
    const columns = [...sheet.querySelectorAll('.column')]
    for (const column of columns) column.hidden = [...column.children].every((section) => section.hidden)
    const visibleColumns = columns.filter((column) => !column.hidden).length
    sheet.hidden = visibleColumns === 0
    sheet.classList.toggle('sheet--single', visibleColumns === 1)
  }

  function careerKey(entry) {
    return JSON.stringify([entry.role, entry.organization, entry.period])
  }

  function careerEntry(entry, key, open) {
    const item = element('details', '', 'history-item')
    item.dataset.profileExperience = key
    item.open = open

    const summary = element('summary')
    const role = element('span', '', 'history-role')
    role.append(element('strong', entry.role))
    if (entry.organization) role.append(element('span', entry.organization))
    summary.append(element('span', entry.period, 'history-date'), role)
    item.append(summary)
    if (entry.description) item.append(element('p', entry.description))
    return item
  }

  function renderCareer(experience) {
    const signature = JSON.stringify(experience)
    if (signature === renderedExperience) return

    const saved = new Map([...history.children].map((item) => [item.dataset.profileExperience, item.open]))
    const keys = experience.map(careerKey)
    const retainOpen = keys.some((key) => saved.has(key))
    history.replaceChildren(...experience.map((entry, index) => {
      const key = keys[index]
      return careerEntry(entry, key, retainOpen ? saved.get(key) === true : index === 0)
    }))

    career.hidden = experience.length === 0
    for (const link of careerLinks) {
      link.hidden = career.hidden
      if (career.hidden) link.removeAttribute('aria-current')
    }
    renderedExperience = signature
  }

  function renderContent(content) {
    if (!content?.profile) return
    const signature = JSON.stringify(content.profile)
    if (signature === renderedProfile) return

    if (resume) renderResume(content.profile)
    if (history) renderCareer(content.profile.experience)
    renderedProfile = signature
  }

  function refreshProfile() {
    return window.refreshPortfolioContent?.().then(renderContent)
  }

  if (portrait) {
    portrait.addEventListener('error', () => { portrait.hidden = true })
    if (portrait.complete && !portrait.naturalWidth) portrait.hidden = true
  }

  const ready = Promise.resolve(window.portfolioContent).then(renderContent)
  if (printButton) {
    ready.finally(() => { printButton.hidden = false })
    printButton.addEventListener('click', async () => {
      printButton.disabled = true
      try {
        await ready
        await refreshProfile()
        await Promise.all([document.fonts?.ready, portrait?.decode().catch(() => {})])
        window.print()
      } finally {
        printButton.disabled = false
      }
    })
  }

  addEventListener('focus', refreshProfile)
  addEventListener('pageshow', (event) => { if (event.persisted) refreshProfile() })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshProfile() })
})()
