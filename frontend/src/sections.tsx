import AssessmentOutlined from '@mui/icons-material/AssessmentOutlined'
import BadgeOutlined from '@mui/icons-material/BadgeOutlined'
import DashboardOutlined from '@mui/icons-material/DashboardOutlined'
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined'
import SwapHoriz from '@mui/icons-material/SwapHoriz'
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import ShoppingCartOutlined from '@mui/icons-material/ShoppingCartOutlined'

export const sections = [
  { path: '/', label: 'Panel', icon: <DashboardOutlined /> },
  { path: '/inventario', label: 'Inventario', icon: <Inventory2Outlined /> },
  { path: '/movimientos', label: 'Movimientos', icon: <SwapHoriz /> },
  { path: '/reposicion', label: 'Reposición', icon: <ShoppingCartOutlined /> },
  { path: '/inventario-fisico', label: 'Inventario físico', icon: <FactCheckOutlined /> },
  { path: '/catalogos', label: 'Catálogos', icon: <SettingsOutlined /> },
  { path: '/personal', label: 'Personal', icon: <BadgeOutlined /> },
  { path: '/informes', label: 'Informes', icon: <AssessmentOutlined /> },
]
