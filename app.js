const root = document.documentElement
const themeMenu = document.querySelector('.theme-menu')
const themeButtons = [...themeMenu.querySelectorAll('[data-set-theme]')]
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')

const localEditor = document.querySelector('[data-local-editor]')
if (localEditor && location.port === '8001' && ['127.0.0.1', 'localhost'].includes(location.hostname)) {
  localEditor.hidden = false
}

window.portfolioContent?.then((content) => {
  if (!content) return
  for (const link of document.querySelectorAll('[data-resume]')) {
    const path = content.resumes[link.dataset.resume]
    if (path) link.href = path
  }
})

function indicateTheme() {
  for (const button of themeButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.setTheme === root.dataset.theme))
  }
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--bg').trim()
}

indicateTheme()

for (const button of themeButtons) {
  button.addEventListener('click', () => {
    themeMenu.open = false
    themeMenu.querySelector('summary').focus()
    const theme = button.dataset.setTheme
    if (root.dataset.theme === theme) return

    const apply = () => {
      root.dataset.theme = theme
      indicateTheme()
      try {
        localStorage.setItem('luis-theme', theme)
      } catch {}
    }

    if (!reduceMotion.matches && document.startViewTransition) {
      document.startViewTransition(apply)
    } else {
      apply()
    }
  })
}

document.addEventListener('pointerdown', (event) => {
  if (themeMenu.open && !themeMenu.contains(event.target)) themeMenu.open = false
})

themeMenu.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && themeMenu.open) {
    themeMenu.open = false
    themeMenu.querySelector('summary').focus()
  }
})

if ('IntersectionObserver' in window && !reduceMotion.matches) {
  root.classList.add('reveal-ready')
  const reveal = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)
      }
    }
  }, { threshold: 0.08 })
  for (const item of document.querySelectorAll('.reveal')) reveal.observe(item)
}

const links = [...document.querySelectorAll('.site-header nav a')]
const sections = links.map((link) => document.querySelector(link.hash))
let progressFrame = 0
let previousSection = -1

function updateProgress() {
  progressFrame = 0
  const maxScroll = root.scrollHeight - innerHeight
  root.style.setProperty('--scroll', maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0)
  const cutoff = Math.min(220, innerHeight * 0.34)
  const currentSection = sections.findLastIndex((section) => section && !section.hidden && section.getBoundingClientRect().top <= cutoff)
  if (previousSection === currentSection) return

  links[previousSection]?.removeAttribute('aria-current')
  links[currentSection]?.setAttribute('aria-current', 'location')
  previousSection = currentSection
}

function scheduleProgress() {
  if (!progressFrame) progressFrame = requestAnimationFrame(updateProgress)
}

addEventListener('scroll', scheduleProgress, { passive: true })
addEventListener('resize', scheduleProgress)
scheduleProgress()

const portrait = document.querySelector('.portrait-stage')
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduceMotion.matches) {
  portrait.addEventListener('pointermove', (event) => {
    const bounds = portrait.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    portrait.style.setProperty('--portrait-x', `${y * -8}deg`)
    portrait.style.setProperty('--portrait-y', `${x * 8}deg`)
  })
  portrait.addEventListener('pointerleave', () => {
    portrait.style.removeProperty('--portrait-x')
    portrait.style.removeProperty('--portrait-y')
  })
}
