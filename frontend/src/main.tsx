import '@fontsource-variable/figtree'
import '@fontsource-variable/oswald'
import { CssBaseline, ThemeProvider } from '@mui/material'
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { ApiError } from './api'
import AuthLayout from './AuthLayout'
import './banderas.css'
import './barraScroll'
import Layout from './Layout'
import Login from './pages/Login'
import Articulo from './pages/Articulo'
import ArticuloResumen from './pages/ArticuloResumen'
import Inventario from './pages/Inventario'
import Movimientos from './pages/Movimientos'
import CambioEmail from './pages/CambioEmail'
import Catalogos from './pages/Catalogos'
import Cierre from './pages/Cierre'
import Configurar from './pages/Configurar'
import Panel from './pages/Panel'
import Informe from './pages/Informes'
import InventarioFisico from './pages/InventarioFisico'
import Ajustes from './pages/Ajustes'
import Olvide from './pages/Olvide'
import Personal from './pages/Personal'
import Restablecer from './pages/Restablecer'
import Reposicion from './pages/Reposicion'
import { theme } from './theme'
import { toast } from './toast'

const router = createBrowserRouter([
  {
    Component: AuthLayout,
    children: [
      { path: '/login', Component: Login },
      { path: '/configurar', Component: Configurar },
      { path: '/olvide', Component: Olvide },
      { path: '/restablecer', Component: Restablecer },
      { path: '/confirmar-email', element: <CambioEmail /> },
      { path: '/cancelar-email', element: <CambioEmail cancel /> },
    ],
  },
  {
    Component: Layout,
    children: [
      { path: '/', element: <Panel /> },
      { path: '/inventario', element: <Inventario /> },
      { path: '/inventario/nuevo', element: <Articulo /> },
      { path: '/inventario/:sku', element: <ArticuloResumen /> },
      { path: '/inventario/:sku/editar', element: <Articulo /> },
      { path: '/informe', element: <Informe /> },
      { path: '/movimientos', element: <Movimientos /> },
      { path: '/reposicion', element: <Reposicion /> },
      { path: '/inventario-fisico', element: <InventarioFisico /> },
      { path: '/inventario-fisico/:periodo', element: <Cierre /> },
      { path: '/catalogos', element: <Catalogos /> },
      { path: '/personal', element: <Personal /> },
      { path: '/ajustes', element: <Ajustes /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

// Before the first paint, so a dark screen never flashes white
const savedMode = localStorage.getItem('mui-mode') ?? 'system'
if (savedMode === 'dark' || (savedMode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
  document.documentElement.dataset.theme = 'dark'
}

const queryClient = new QueryClient({
  // Every action that fails says so, without each page having to remember it
  mutationCache: new MutationCache({
    onError: (error) => toast(error instanceof ApiError ? error.message : 'No se pudo conectar con el servidor. Intente de nuevo.', 'error'),
  }),
  // Offline it fails right away, instead of waiting in silence and saving later
  defaultOptions: { mutations: { networkMode: 'always' } },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme} defaultMode="system" disableTransitionOnChange>
      <CssBaseline enableColorScheme />
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
)
