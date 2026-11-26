const portfolioUrl = new URL('http://127.0.0.1:8001/')
const categories = {
  grafico: 'Diseño Gráfico',
  web: 'Diseño Web',
  foto: 'Fotografías',
  video: 'Videos'
}

const workForm = document.querySelector('#work-form')
const workLegend = document.querySelector('#work-legend')
const workStatus = document.querySelector('#work-status')
const workList = document.querySelector('#saved-works')
const saveWork = document.querySelector('#save-work')
const cancelWork = document.querySelector('#cancel-work')
const showDemos = document.querySelector('#show-demos')
const logout = document.querySelector('#logout')
const fieldsets = document.querySelectorAll('[data-editor-controls]')
const resumeForms = [...document.querySelectorAll('[data-resume-form]')]
const profileEditor = createProfileEditor(document.querySelector('#profile-form'), { save, message })

let content = null
let editing = null
let writing = false
let requestId = crypto.randomUUID?.()

function field(name) {
  return workForm.elements.namedItem(name)
}

function message(target, text, error = false) {
  target.dataset.error = String(error)
  target.textContent = text
}

function assetUrl(relativePath) {
  if (!relativePath) return ''
  const url = new URL(relativePath, portfolioUrl)
  return url.origin === portfolioUrl.origin && url.pathname.startsWith('/assets/') ? url.href : ''
}

function updateControls() {
  const locked = writing || !content
  for (const fieldset of fieldsets) fieldset.disabled = locked
  showDemos.disabled = locked
  logout.disabled = writing
  for (const button of workList.querySelectorAll('button')) button.disabled = locked
}

function updateVideoFields() {
  const acceptsVideo = field('category').value === 'video'
  document.querySelector('#video-field').hidden = !acceptsVideo
  field('video').disabled = !acceptsVideo

  const canRemove = acceptsVideo && Boolean(editing?.video)
  document.querySelector('#remove-video-field').hidden = !canRemove
  field('removeVideo').disabled = !canRemove
}

function resetWork() {
  workForm.reset()
  editing = null
  requestId = crypto.randomUUID?.()
  workLegend.textContent = 'Agregar un trabajo'
  saveWork.textContent = 'Agregar trabajo'
  cancelWork.hidden = true
  field('image').required = true
  document.querySelector('#current-cover').hidden = true
  updateVideoFields()
}

function editWork(work) {
  if (writing) return
  resetWork()
  message(workStatus, '')
  editing = work
  for (const name of ['title', 'category', 'description', 'imageAlt', 'link']) {
    field(name).value = work[name] ?? ''
  }
  field('visible').checked = work.visible
  field('image').required = false
  document.querySelector('#current-cover').hidden = false
  workLegend.textContent = 'Editar trabajo'
  saveWork.textContent = 'Guardar cambios'
  cancelWork.hidden = false
  updateVideoFields()
  field('title').focus()
}

function workRow(work) {
  const item = document.createElement('li')
  const thumbnail = document.createElement('img')
  thumbnail.alt = ''
  thumbnail.loading = 'lazy'
  const source = assetUrl(work.image)
  if (source) thumbnail.src = source

  const details = document.createElement('div')
  const title = document.createElement('strong')
  title.textContent = work.title
  const category = document.createElement('small')
  category.textContent = categories[work.category] + (work.visible ? ' · Visible' : ' · Oculto')
  details.append(title, category)

  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'button secondary'
  button.textContent = 'Editar'
  button.setAttribute('aria-label', 'Editar ' + work.title)
  button.addEventListener('click', () => editWork(work))
  item.append(thumbnail, details, button)
  return item
}

function renderContent() {
  showDemos.checked = content.showDemos
  workList.replaceChildren(...[...content.works].reverse().map(workRow))
  document.querySelector('#empty-works').hidden = content.works.length > 0
  for (const form of resumeForms) {
    const preview = form.querySelector('[data-view-resume]')
    const source = assetUrl(content.resumes[form.dataset.resumeForm])
    if (source) preview.href = source
    preview.hidden = !source
  }
  profileEditor.sync(content.profile)
  updateControls()
}

async function requestContent(url, options) {
  let response
  try {
    response = await fetch(url, options)
  } catch {
    throw new Error('Se perdió la conexión con el editor local.')
  }
  const data = await response.json().catch(() => null)
  if (response.status === 401) location.replace('/login')
  if (!response.ok) throw new Error(data?.error || 'No fue posible guardar los cambios.')
  if (!Array.isArray(data?.works) || typeof data.showDemos !== 'boolean' || !data.resumes) {
    throw new Error('El editor recibió datos incompletos.')
  }
  return data
}

async function save({ url, body, headers, status, confirmation, onSuccess }) {
  if (writing || !content) return
  writing = true
  updateControls()
  message(status, 'Guardando…')
  try {
    content = await requestContent(url, { method: 'POST', body, headers })
    renderContent()
    onSuccess?.(content)
    message(status, confirmation)
  } catch (error) {
    showDemos.checked = content.showDemos
    message(status, error.message, true)
  } finally {
    writing = false
    updateControls()
  }
}

workForm.addEventListener('submit', (event) => {
  event.preventDefault()
  const body = new FormData()
  for (const name of ['title', 'category', 'description', 'imageAlt', 'link']) {
    body.set(name, field(name).value.trim())
  }
  body.set('visible', String(field('visible').checked))
  if (!editing && requestId) body.set('requestId', requestId)
  if (field('image').files.length) body.set('image', field('image').files[0])
  if (!field('video').disabled && field('video').files.length) body.set('video', field('video').files[0])
  if (!field('removeVideo').disabled && field('removeVideo').checked) body.set('removeVideo', 'true')
  save({
    url: editing ? '/api/works/' + encodeURIComponent(editing.id) : '/api/works',
    body,
    status: workStatus,
    confirmation: editing ? 'Cambios guardados.' : 'Trabajo agregado.',
    onSuccess: resetWork
  })
})

field('category').addEventListener('change', updateVideoFields)
cancelWork.addEventListener('click', () => {
  resetWork()
  message(workStatus, '')
  field('title').focus()
})

showDemos.addEventListener('change', () => {
  save({
    url: '/api/settings',
    body: JSON.stringify({ showDemos: showDemos.checked }),
    headers: { 'Content-Type': 'application/json' },
    status: document.querySelector('#settings-status'),
    confirmation: showDemos.checked ? 'Ejemplos visibles en el portafolio.' : 'Ejemplos ocultos en el portafolio.'
  })
})

for (const form of resumeForms) {
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    save({
      url: '/api/resumes/' + form.dataset.resumeForm,
      body: new FormData(form),
      status: form.querySelector('[data-resume-status]'),
      confirmation: 'El PDF descargable se actualizó.',
      onSuccess: () => form.reset()
    })
  })
}

const editorStatus = document.querySelector('#editor-status')
logout.addEventListener('click', async () => {
  logout.disabled = true
  try {
    const response = await fetch('/api/auth/logout', { method: 'POST' })
    if (!response.ok && response.status !== 401) throw new Error()
    location.replace('/login')
  } catch {
    logout.disabled = false
    message(editorStatus, 'No se pudo cerrar la sesión. Intenta de nuevo.', true)
  }
})

requestContent('/api/content')
  .then((loaded) => {
    content = loaded
    renderContent()
    message(editorStatus, '')
  })
  .catch((error) => message(editorStatus, error.message, true))
