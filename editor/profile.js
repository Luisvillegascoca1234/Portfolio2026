function createProfileEditor(form, { save, message }) {
  const identityFields = ['name', 'headline', 'email', 'phone', 'location', 'address', 'summary']
  const groupDefinitions = {
    areas: {
      itemName: 'área', maximum: 12,
      fields: [['value', 'Área de trabajo', 60]]
    },
    experience: {
      itemName: 'puesto', maximum: 40,
      fields: [
        ['role', 'Puesto', 200],
        ['organization', 'Organización', 200],
        ['period', 'Período', 100],
        ['description', 'Descripción', 1600, 3]
      ]
    },
    education: {
      itemName: 'formación', maximum: 40,
      fields: [['title', 'Título', 200], ['details', 'Institución, año y detalles', 1600, 3]]
    },
    courses: {
      itemName: 'curso', maximum: 40,
      fields: [['title', 'Título', 200], ['details', 'Institución, año y detalles', 1600, 3]]
    },
    skills: {
      itemName: 'competencia', maximum: 40,
      fields: [['name', 'Nombre de la competencia', 200], ['details', 'Detalles', 1600, 3]]
    }
  }
  const groups = Object.entries(groupDefinitions).map(([key, definition]) => {
    const section = form.querySelector('[data-profile-group="' + key + '"]')
    return {
      ...definition, key, section,
      list: section.querySelector('[data-items]'),
      count: section.querySelector('[data-count]'),
      add: section.querySelector('[data-add]')
    }
  })
  const saveButton = form.querySelector('#save-profile')
  const discardButton = form.querySelector('#discard-profile')
  const draftStatus = form.querySelector('#profile-draft')
  const status = form.querySelector('#profile-status')
  let savedProfile = null
  let savedValue = ''

  function text(value) {
    return typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : ''
  }

  function profileFrom(readIdentity, readGroup) {
    const profile = Object.fromEntries(identityFields.map(name => [name, text(readIdentity(name))]))
    for (const group of groups) {
      profile[group.key] = readGroup(group)
    }
    return profile
  }

  function rowValue(group, readField) {
    if (group.key === 'areas') return text(readField('value'))
    return Object.fromEntries(group.fields.map(([name]) => [name, text(readField(name))]))
  }

  function readForm() {
    return profileFrom(
      name => form.elements.namedItem(name).value,
      group => Array.from(group.list.children, row => rowValue(
        group, name => row.querySelector('[data-entry-field="' + name + '"]').value
      ))
    )
  }

  function updateDraftState() {
    const hasChanges = savedProfile !== null && JSON.stringify(readForm()) !== savedValue
    saveButton.disabled = !hasChanges
    discardButton.disabled = !hasChanges
    const nextMessage = hasChanges ? 'Cambios sin guardar.' : ''
    if (draftStatus.textContent !== nextMessage) draftStatus.textContent = nextMessage
  }

  function refreshGroup(group) {
    const rows = [...group.list.children]
    group.count.textContent = rows.length
    group.add.disabled = rows.length >= group.maximum
    rows.forEach((row, index) => {
      const [primary, ...additional] = row.querySelectorAll('[data-entry-field]')
      const first = primary.value.trim()
      primary.required = additional.some(input => input.value.trim())
      primary.setCustomValidity(primary.required && !first ? 'Completa este campo para guardar la entrada.' : '')
      const title = group.itemName[0].toUpperCase() + group.itemName.slice(1)
      row.querySelector('summary').textContent = first || title + ' ' + (index + 1)
      for (const button of row.querySelectorAll('button[data-action]')) {
        button.setAttribute('aria-label', button.textContent + ' ' + group.itemName + ' ' + (index + 1))
      }
      row.querySelector('[data-action="up"]').disabled = index === 0
      row.querySelector('[data-action="down"]').disabled = index === rows.length - 1
    })
  }

  function makeRow(group, entry) {
    const row = document.createElement('li')
    const disclosure = document.createElement('details')
    disclosure.className = 'profile-entry'
    const summary = document.createElement('summary')
    const body = document.createElement('div')
    body.className = 'profile-entry-body'
    const fields = document.createElement('div')
    fields.className = 'profile-entry-fields'

    for (const [name, caption, maximum, rows] of group.fields) {
      const label = document.createElement('label')
      label.textContent = caption
      const input = document.createElement(rows ? 'textarea' : 'input')
      if (rows) input.rows = rows
      else input.type = 'text'
      input.dataset.entryField = name
      input.maxLength = maximum
      input.value = group.key === 'areas' ? (entry ?? '') : (entry?.[name] ?? '')
      label.append(input)
      fields.append(label)
    }

    const actions = document.createElement('div')
    actions.className = 'profile-entry-actions'
    for (const [action, caption] of [['up', 'Subir'], ['down', 'Bajar'], ['remove', 'Quitar']]) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'button secondary'
      button.dataset.action = action
      button.textContent = caption
      actions.append(button)
    }

    body.append(fields, actions)
    disclosure.append(summary, body)
    row.append(disclosure)
    return row
  }

  function loadSavedProfile() {
    for (const name of identityFields) {
      form.elements.namedItem(name).value = savedProfile[name]
    }
    for (const group of groups) {
      group.list.replaceChildren(...savedProfile[group.key].map(entry => makeRow(group, entry)))
      refreshGroup(group)
    }
  }

  function sync(profile, replaceDraft = false) {
    const currentValue = savedProfile ? JSON.stringify(readForm()) : ''
    const allowReplacement = replaceDraft || currentValue === savedValue
    savedProfile = profileFrom(name => profile?.[name], group => {
      const entries = profile?.[group.key]
      return Array.isArray(entries) ? entries.map(entry => rowValue(
        group, name => group.key === 'areas' ? entry : entry?.[name]
      )) : []
    })
    savedValue = JSON.stringify(savedProfile)
    if (allowReplacement && currentValue !== savedValue) loadSavedProfile()
    updateDraftState()
  }

  function noteEdit(group) {
    if (group) refreshGroup(group)
    updateDraftState()
    message(status, '')
  }

  for (const group of groups) {
    group.add.addEventListener('click', () => {
      if (group.list.children.length >= group.maximum) return
      const row = makeRow(group)
      row.querySelector('details').open = true
      group.list.append(row)
      noteEdit(group)
      row.querySelector('[data-entry-field]').focus()
    })

    group.list.addEventListener('click', event => {
      const button = event.target.closest('button[data-action]')
      if (!button) return
      const row = button.closest('li')
      let focusTarget = row.querySelector('summary')
      if (button.dataset.action === 'up' && row.previousElementSibling) {
        group.list.insertBefore(row, row.previousElementSibling)
      } else if (button.dataset.action === 'down' && row.nextElementSibling) {
        group.list.insertBefore(row.nextElementSibling, row)
      } else if (button.dataset.action === 'remove') {
        const sibling = row.nextElementSibling ?? row.previousElementSibling
        focusTarget = sibling?.querySelector('summary') ?? group.add
        row.remove()
      }
      noteEdit(group)
      focusTarget.focus()
    })
  }

  form.addEventListener('input', event => {
    noteEdit(groups.find(group => group.section.contains(event.target)))
  })

  form.addEventListener('invalid', event => {
    for (let details = event.target.closest('details'); details; details = details.parentElement.closest('details')) {
      details.open = true
    }
  }, true)

  discardButton.addEventListener('click', () => {
    loadSavedProfile()
    updateDraftState()
    message(status, 'Cambios descartados.')
    form.querySelector('summary').focus()
  })

  form.addEventListener('submit', event => {
    event.preventDefault()
    if (saveButton.disabled) return
    const profile = readForm()
    for (const name of ['name', 'headline']) {
      if (profile[name]) continue
      const input = form.elements.namedItem(name)
      input.closest('details').open = true
      input.focus()
      message(status, 'Completa el nombre y el titular profesional.', true)
      return
    }
    save({
      url: '/api/profile',
      body: JSON.stringify(profile),
      headers: { 'Content-Type': 'application/json' },
      status,
      confirmation: 'CV web y trayectoria guardados.',
      onSuccess: content => sync(content.profile, true)
    })
  })

  return { sync }
}
