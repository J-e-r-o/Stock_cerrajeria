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
import Section from './pages/Section'
import { sections } from './sections'
import { theme } from './theme'

const router = createBrowserRouter([
  { path: '/login', Component: Login },
  {
    Component: Layout,
    children: [
      ...sections.map(({ path, label }) => ({ path, element: <Section title={label} /> })),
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
