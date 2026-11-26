const form = document.querySelector('#login-form')
const fields = document.querySelector('#login-fields')
const submit = document.querySelector('#login-submit')
const status = document.querySelector('#login-status')
const username = form.elements.namedItem('username')
const password = form.elements.namedItem('password')
const repeatPassword = form.elements.namedItem('repeatPassword')
let setupRequired = false

function message(text, isError = false) {
  status.textContent = text
  status.dataset.error = String(isError)
}

function showMode(isSetup) {
  setupRequired = isSetup
  const endpoint = isSetup ? 'setup' : 'login'
  form.action = '/api/auth/' + endpoint
  document.querySelector('#login-heading').textContent = isSetup ? 'Crea tu acceso' : 'Acceso al editor'
  document.querySelector('#login-description').textContent = isSetup
    ? 'Elige un usuario y una contraseña de al menos 8 caracteres.'
    : 'Introduce tu usuario y contraseña para gestionar el contenido.'
  document.querySelector('#repeat-password').hidden = !isSetup
  repeatPassword.disabled = !isSetup
  password.autocomplete = isSetup ? 'new-password' : 'current-password'
  submit.textContent = isSetup ? 'Crear acceso' : 'Entrar'
}

async function loadAccess() {
  try {
    const response = await fetch('/api/auth/status', { cache: 'no-store' })
    if (!response.ok) throw new Error()
    const auth = await response.json()
    if (auth.authenticated) {
      location.replace('/')
      return
    }
    showMode(auth.setupRequired)
    fields.disabled = false
    message('')
    username.focus()
  } catch {
    message('No se pudo comprobar el acceso. Recarga la página para intentar de nuevo.', true)
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (setupRequired && password.value !== repeatPassword.value) {
    message('Las contraseñas no coinciden.', true)
    repeatPassword.focus()
    return
  }

  fields.disabled = true
  message(setupRequired ? 'Creando el acceso…' : 'Comprobando las credenciales…')
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.value.trim(), password: password.value })
    })
    const auth = await response.json().catch(() => null)
    if (!response.ok || !auth?.authenticated) {
      if (setupRequired && response.status === 409) {
        showMode(false)
        repeatPassword.value = ''
      }
      throw new Error(auth?.error || 'No se pudo iniciar sesión.')
    }
    form.reset()
    location.replace('/')
  } catch (error) {
    fields.disabled = false
    message(error.message, true)
    password.focus()
  }
})

loadAccess()
