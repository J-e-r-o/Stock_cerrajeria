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
import Section from './pages/Section'
import { theme } from './theme'

const router = createBrowserRouter([
  { path: '/login', Component: Login },
  {
    Component: Layout,
    children: [
      { path: '/', element: <Section title="Panel" /> },
      { path: '/inventario', element: <Inventario /> },
      { path: '/movimientos', element: <Movimientos /> },
      { path: '/catalogos', element: <Catalogos /> },
      { path: '/informes', element: <Section title="Informes" /> },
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
