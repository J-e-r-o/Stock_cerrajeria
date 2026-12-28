import { BARRA_MS } from './theme'

const raiz = document.documentElement
let alto = 0
let quitar: number | undefined

/** The browser shows and removes the page's scrollbar at once: this marks when it is needed, for the theme to fade it */
new ResizeObserver(() => {
  const nuevo = document.body.getBoundingClientRect().height
  const necesaria = nuevo > window.innerHeight + 0.5
  if (necesaria) {
    window.clearTimeout(quitar)
    raiz.style.minHeight = ''
  } else if ('barra' in raiz.dataset) {
    // Keeps the page scrollable until the bar has faded out
    raiz.style.minHeight = `${alto}px`
    quitar = window.setTimeout(() => { raiz.style.minHeight = '' }, BARRA_MS)
  }
  raiz.toggleAttribute('data-barra', necesaria)
  alto = nuevo
}).observe(document.body)
