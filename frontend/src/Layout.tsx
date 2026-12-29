import Logout from '@mui/icons-material/Logout'
import Menu from '@mui/icons-material/Menu'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import {
  AppBar,
  Box,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import logo from './assets/logo-car.png'
import { getSession, logout } from './auth'
import { sections } from './sections'
import { brand, navySurface } from './theme'
import ToastHost from './ToastHost'
import { useStockUpdates } from './useStockUpdates'

const WIDTH = 260

export default function Layout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [session, setSession] = useState(getSession)
  useStockUpdates(session?.token)

  if (!session) return <Navigate to="/login" replace />

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  const menu = (
    <Stack sx={{ height: '100%' }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', px: 2.5, py: 3 }}>
        <Box component="img" src={logo} alt="" sx={{ width: 64, height: 26, objectFit: 'cover' }} />
        <Box>
          <Typography variant="h6" component="p" sx={{ lineHeight: 1.1 }}>
            Cerrajería
          </Typography>
          <Typography variant="overline" sx={{ opacity: 0.75, lineHeight: 1 }}>
            Punta Shopping
          </Typography>
        </Box>
      </Stack>

      <List component="nav" sx={{ flex: 1 }}>
        {sections.map(({ path, label, icon }) => (
          <ListItemButton
            key={path}
            component={NavLink}
            to={path}
            // Panel is the start of every other path
            end={path === '/'}
            onClick={() => setOpen(false)}
            sx={{
              borderLeft: '4px solid transparent',
              '&.active': { borderLeftColor: brand.lime, bgcolor: 'rgba(255,255,255,0.08)' },
              '&:hover': { bgcolor: 'rgba(255,255,255,0.12)' },
            }}
          >
            <ListItemIcon sx={{ color: 'inherit', minWidth: 40 }}>{icon}</ListItemIcon>
            <ListItemText primary={label} slotProps={{ primary: { variant: 'button' } }} />
          </ListItemButton>
        ))}
      </List>

      <Stack
        direction="row"
        sx={{ alignItems: 'center', px: 2.5, py: 2, borderTop: '1px solid rgba(255,255,255,0.15)' }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap>{session.name}</Typography>
          <Typography variant="body2" noWrap sx={{ opacity: 0.75 }}>
            {session.email}
          </Typography>
        </Box>
        <IconButton
          component={NavLink}
          to="/ajustes"
          onClick={() => setOpen(false)}
          aria-label="Ajustes de usuario"
          sx={{ color: 'inherit' }}
        >
          <SettingsOutlined />
        </IconButton>
        <IconButton onClick={handleLogout} aria-label="Cerrar sesión" sx={{ color: 'inherit' }}>
          <Logout />
        </IconButton>
      </Stack>
    </Stack>
  )

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh' }}>
      <AppBar position="fixed" elevation={0} sx={[{ displayPrint: 'none' }, navySurface]}>
        <Toolbar>
          <IconButton edge="start" color="inherit" onClick={() => setOpen(true)} aria-label="Abrir menú">
            <Menu />
          </IconButton>
          <Typography variant="h6" component="p" sx={{ ml: 1 }}>
            Cerrajería PS
          </Typography>
        </Toolbar>
      </AppBar>

      <Drawer
        variant="temporary"
        open={open}
        onClose={() => setOpen(false)}
        // MUI's default covers most of the way in 100 ms: the menu seems to just appear
        transitionDuration={{ enter: 400, exit: 250 }}
        slotProps={{
          paper: { sx: [{ width: WIDTH, border: 0, '--barra': 'rgba(255,255,255,0.5)', '--barra-hover': '#fff' }, navySurface] },
          transition: { easing: { enter: 'cubic-bezier(0.4, 0, 0.2, 1)', exit: 'cubic-bezier(0.4, 0, 1, 1)' } },
        }}
      >
        {menu}
      </Drawer>
      {/* Always leaves the place of the scrollbar: if not, everything would change its width when it comes and goes */}
      <Box component="main" sx={{ flex: 'none', width: 'calc(100vw - var(--ancho-barra, 0px))', p: { xs: 2, md: 4 }, '@media print': { width: '100%' } }}>
        <Toolbar sx={{ displayPrint: 'none' }} />
        <Box key={pathname} sx={{ animation: 'aparecer 160ms ease-out' }}>
          <Outlet context={setSession} />
        </Box>
      </Box>
      <ToastHost />
    </Box>
  )
}
