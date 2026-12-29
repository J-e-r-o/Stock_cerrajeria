import { BARRA_MS } from './theme'

const raiz = document.documentElement
let alto = 0
let quitar: number | undefined

/** Width of the bar, there or not: 0 on phones, where it floats over the page */
function anchoBarra() {
  const prueba = document.createElement('div')
  prueba.style.cssText = 'position: fixed; visibility: hidden; width: 50px; height: 50px; overflow: scroll'
  raiz.append(prueba)
  const ancho = prueba.offsetWidth - prueba.clientWidth
  prueba.remove()
  return ancho
}

/** The browser shows and removes the page's scrollbar at once: this marks when it is needed, for the theme to fade it */
new ResizeObserver(() => {
  // Every time: in Firefox it changes with the zoom
  raiz.style.setProperty('--ancho-barra', `${anchoBarra()}px`)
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
