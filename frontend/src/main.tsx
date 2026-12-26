import '@fontsource-variable/figtree'
import '@fontsource-variable/oswald'
import { CssBaseline, ThemeProvider } from '@mui/material'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import Layout from './Layout'
import Login from './pages/Login'
import Inventario from './pages/Inventario'
import Movimientos from './pages/Movimientos'
import Catalogos from './pages/Catalogos'
import Panel from './pages/Panel'
import InventarioFisico from './pages/InventarioFisico'
import Informes from './pages/Informes'
import Ajustes from './pages/Ajustes'
import Olvide from './pages/Olvide'
import Personal from './pages/Personal'
import Restablecer from './pages/Restablecer'
import Reposicion from './pages/Reposicion'
import { theme } from './theme'

const router = createBrowserRouter([
  { path: '/login', Component: Login },
  { path: '/olvide', Component: Olvide },
  { path: '/restablecer', Component: Restablecer },
  {
    Component: Layout,
    children: [
      { path: '/', element: <Panel /> },
      { path: '/inventario', element: <Inventario /> },
      { path: '/movimientos', element: <Movimientos /> },
      { path: '/reposicion', element: <Reposicion /> },
      { path: '/inventario-fisico', element: <InventarioFisico /> },
      { path: '/catalogos', element: <Catalogos /> },
      { path: '/personal', element: <Personal /> },
      { path: '/informes', element: <Informes /> },
      { path: '/ajustes', element: <Ajustes /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

const queryClient = new QueryClient()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
)
