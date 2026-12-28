import { useLocation, useNavigate } from 'react-router'

const PAGINAS = {
  almacen: { texto: 'almacén nuevo', ruta: '/catalogos' },
  proveedor: { texto: 'proveedor nuevo', ruta: '/catalogos' },
  categoria: { texto: 'categoría nueva', ruta: '/catalogos' },
  cliente: { texto: 'cliente nuevo', ruta: '/catalogos' },
  articulo: { texto: 'artículo nuevo', ruta: '/inventario/nuevo' },
}
export type Item = keyof typeof PAGINAS

type Pedido = { item: Item; campo: string; nombre: string; volver: string; estado: object }

/**
 * For a form with lists where something can be missing: goes to the page that adds it, and comes back with the form as it was.
 * salir runs just before leaving and gives the draft, that useRegreso reads at the return.
 * Everything travels in the state of the history, so it also survives the back button.
 */
export function useAgregar(salir: () => unknown) {
  const navigate = useNavigate()
  const { pathname, state } = useLocation()

  return (item: Item, campo: string) => ({
    texto: PAGINAS[item].texto,
    ir: async (nombre: string) => {
      const estado = { ...state, borrador: salir(), creado: undefined }
      await navigate(pathname, { replace: true, state: estado })
      await navigate(PAGINAS[item].ruta, { state: { pedido: { item, campo, nombre, volver: pathname, estado } satisfies Pedido } })
    },
  })
}

/** The draft that useAgregar kept, and what was added, for the field that asked for it */
export function useRegreso<Borrador>() {
  const { state } = useLocation()
  return {
    borrador: state?.borrador as Borrador | undefined,
    creado: state?.creado as { campo: string; id: number } | undefined,
  }
}

/** The other side: what the form that sent us here asked to add, if any. Without an id, nothing was added. */
export function usePedido() {
  const navigate = useNavigate()
  const pedido: Pedido | undefined = useLocation().state?.pedido

  return {
    pedido,
    regresar: (id?: number) => pedido && navigate(pedido.volver, {
      replace: true,
      state: { ...pedido.estado, creado: id && { campo: pedido.campo, id } },
    }),
  }
}
