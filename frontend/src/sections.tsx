import AssessmentOutlined from '@mui/icons-material/AssessmentOutlined'
import BadgeOutlined from '@mui/icons-material/BadgeOutlined'
import CategoryOutlined from '@mui/icons-material/CategoryOutlined'
import DashboardOutlined from '@mui/icons-material/DashboardOutlined'
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined'
import SwapHoriz from '@mui/icons-material/SwapHoriz'
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import ShoppingCartOutlined from '@mui/icons-material/ShoppingCartOutlined'
import { brand } from './theme'

// Menu order: daily work first, then control, then setup. White text on every color passes AA contrast.
export const sections = [
  { path: '/', label: 'Panel', icon: <DashboardOutlined />, color: brand.navy },
  { path: '/movimientos', label: 'Movimientos', icon: <SwapHoriz />, color: brand.navy },
  { path: '/inventario', label: 'Inventario', icon: <Inventory2Outlined />, color: '#1F7672' },
  { path: '/reposicion', label: 'Reposición', icon: <ShoppingCartOutlined />, color: '#A8540F' },
  { path: '/inventario-fisico', label: 'Inventario físico', icon: <FactCheckOutlined />, color: '#5A5A9C' },
  { path: '/informes', label: 'Informes', icon: <AssessmentOutlined />, color: '#2F7549' },
  { path: '/catalogos', label: 'Catálogos', icon: <CategoryOutlined />, color: '#87497A' },
  { path: '/personal', label: 'Personal', icon: <BadgeOutlined />, color: '#A5423E' },
]

// In the menu it is the gear next to the user, not a list item
export const ajustes = { path: '/ajustes', label: 'Ajustes', icon: <SettingsOutlined />, color: brand.slate }
