import AssessmentOutlined from '@mui/icons-material/AssessmentOutlined'
import DashboardOutlined from '@mui/icons-material/DashboardOutlined'
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined'
import SwapHoriz from '@mui/icons-material/SwapHoriz'

export const sections = [
  { path: '/', label: 'Panel', icon: <DashboardOutlined /> },
  { path: '/inventario', label: 'Inventario', icon: <Inventory2Outlined /> },
  { path: '/movimientos', label: 'Movimientos', icon: <SwapHoriz /> },
  { path: '/informes', label: 'Informes', icon: <AssessmentOutlined /> },
]
