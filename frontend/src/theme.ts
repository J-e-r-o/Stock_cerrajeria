import { esES } from '@mui/material/locale'
import { createTheme, type Theme } from '@mui/material/styles'
import type {} from '@mui/material/themeCssVarsAugmentation'

export const brand = {
  navy: '#295073',
  navyDark: '#1E3B56',
  navyNight: '#172B3D',
  mist: '#E9EFF4',
  ink: '#1F1F21',
  slate: '#474E56',
  lime: '#E3FC02',
  cyan: '#00FCED',
  background: '#F3F5F7',
}

/** Menu, top bar and login background */
export const navySurface = (theme: Theme) => ({
  backgroundColor: brand.navy,
  color: '#fff',
  ...theme.applyStyles('dark', { backgroundColor: brand.navyNight }),
})

const heading = {
  fontFamily: '"Oswald Variable", sans-serif',
  fontWeight: 500,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
} as const

// Under MUI's md. Only on screens: a printed page is narrow too, and there the table is better
const SMALL_SCREEN = '@media screen and (max-width: 899.95px)'

const buttonText = {
  fontFamily: '"Figtree Variable", sans-serif',
  fontWeight: 600,
  textTransform: 'none',
  letterSpacing: 0,
} as const

/** Options of a select: one step lighter than the dialog behind them */
const floatingList = ({ theme }: { theme: Theme }) => theme.applyStyles('dark', {
  backgroundColor: '#25303B',
  border: `1px solid ${theme.vars!.palette.divider}`,
})

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'data-theme' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: brand.navy, dark: brand.navyDark, contrastText: '#fff' },
        secondary: { main: brand.slate, contrastText: '#fff' },
        text: { primary: brand.ink },
        background: { default: brand.background, paper: '#fff' },
        divider: '#DDE3E9',
      },
    },
    dark: {
      palette: {
        primary: { main: '#8DB8DB', dark: '#B5D3EA', contrastText: '#10202E' },
        secondary: { main: '#A9B4BF', contrastText: '#10202E' },
        text: { primary: '#E8ECF0', secondary: '#A9B4BF' },
        background: { default: '#12181E', paper: '#1B232B' },
        divider: '#323D48',
      },
    },
  },
  shape: { borderRadius: 4 },
  typography: {
    fontFamily: '"Figtree Variable", sans-serif',
    fontWeightRegular: 400,
    h1: heading,
    h2: heading,
    h3: heading,
    h4: heading,
    h5: heading,
    h6: heading,
    button: heading,
    overline: { ...heading, letterSpacing: '0.2em' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        '@keyframes aparecer': { from: { opacity: 0 } },
        '::view-transition-old(root), ::view-transition-new(root)': { animationDuration: '300ms' },
        '@media print': { ':root': { colorScheme: 'light !important' } },
      },
    },
    MuiTypography: {
      styleOverrides: {
        h4: ({ theme }) => ({ color: theme.vars.palette.primary.dark }),
        h5: ({ theme }) => ({ color: theme.vars.palette.primary.dark }),
      },
    },
    MuiSkeleton: {
      defaultProps: { animation: 'wave' },
      styleOverrides: {
        root: {
          // Quick loads never show it
          animation: 'aparecer 200ms ease-out 250ms backwards',
          '@media (prefers-reduced-motion: reduce)': { '&::after': { animation: 'none' } },
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        // Not in typography.button: the menu and the tabs keep the heading font
        root: {
          ...buttonText,
          minHeight: 44,
          variants: [{
            // The dark primary is light, to be readable as text: too bright for a filled button
            props: { variant: 'contained', color: 'primary' },
            style: ({ theme }) => theme.applyStyles('dark', {
              backgroundColor: '#2C5A85',
              color: '#fff',
              '&:hover': { backgroundColor: '#356A9B' },
            }),
          }, {
            props: { variant: 'contained', color: 'error' },
            style: ({ theme }) => theme.applyStyles('dark', {
              backgroundColor: '#A5423E',
              '&:hover': { backgroundColor: '#B94E49' },
            }),
          }],
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: ({ theme }) => ({
          border: `1px solid ${theme.vars.palette.divider}`,
          // The fields scroll and the buttons stay in sight
          '& > form': { display: 'flex', flexDirection: 'column', minHeight: 0 },
          [SMALL_SCREEN]: { margin: 16, width: 'calc(100% - 32px)', maxHeight: 'calc(100% - 32px)' },
        }),
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: ({ theme }) => ({
          padding: '16px 24px',
          color: theme.vars.palette.primary.dark,
          borderBottom: `1px solid ${theme.vars.palette.divider}`,
        }),
      },
    },
    MuiDialogContent: {
      styleOverrides: { root: { scrollbarWidth: 'thin', '.MuiDialogTitle-root + &': { paddingTop: 20 } } },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: ({ theme }) => ({ padding: '12px 24px', borderTop: `1px solid ${theme.vars.palette.divider}` }),
      },
    },
    MuiMenu: { styleOverrides: { paper: floatingList } },
    MuiAutocomplete: { styleOverrides: { paper: floatingList } },
    MuiToggleButton: {
      styleOverrides: { root: buttonText },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        // Bitwarden centers its inline icon assuming inputs at most 40px tall: keep the <input> at 40px and pad the 56px box around it
        root: {
          '&:not(.MuiInputBase-multiline):not(.MuiInputBase-sizeSmall)': {
            paddingTop: 8,
            paddingBottom: 8,
            '& .MuiOutlinedInput-input': { paddingTop: 8.5, paddingBottom: 8.5 },
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: ({ theme }) => ({
          fontVariantNumeric: 'tabular-nums',
          borderBottomColor: theme.vars.palette.divider,
          // Small screens: each row is a card with "label  value" lines, instead of a table to scroll sideways
          [SMALL_SCREEN]: {
            '&[data-label].MuiTableCell-sizeMedium': {
              display: 'flex',
              // Right aligned cells come reversed
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 16,
              padding: '6px 16px',
              border: 0,
              textAlign: 'right',
              '&:first-of-type': { paddingTop: 16 },
              '&:last-of-type': { paddingBottom: 16, borderBottom: `1px solid ${theme.vars.palette.divider}` },
              '&::before': { content: 'attr(data-label)', color: theme.vars.palette.text.secondary, textAlign: 'left', flexShrink: 0 },
            },
          },
        }),
        body: { '&.MuiTableCell-sizeMedium': { fontSize: '1rem' } },
        head: ({ theme }) => ({
          backgroundColor: brand.mist,
          color: brand.navyDark,
          fontWeight: 600,
          ...theme.applyStyles('dark', { backgroundColor: '#25303B', color: '#C9DDED' }),
        }),
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: ({ theme }) => ({
          [SMALL_SCREEN]: {
            '&:has(> [data-label].MuiTableCell-sizeMedium)': { display: 'block' },
            '.MuiTableHead-root &:has(> .MuiTableCell-sizeMedium)': { display: 'none' },
          },
          '.MuiTableBody-root &': { animation: 'aparecer 160ms ease-out' },
          '.MuiTableBody-root &:hover': { backgroundColor: theme.vars.palette.action.hover },
        }),
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        // In dark, MUI turns whatever floats grey
        root: { backgroundImage: 'none' },
        outlined: ({ theme }) => ({ borderColor: theme.vars.palette.divider }),
      },
    },
  },
}, esES)

// Paper is always light. The dark rules are only for screens, so printing does not need to change the theme of the page.
const { applyStyles, generateStyleSheets } = theme
theme.applyStyles = function (this: Theme, scheme, styles) {
  const rules = applyStyles.call(this, scheme, styles)
  return scheme === 'dark' ? { '@media screen': rules } : rules
}
theme.generateStyleSheets = () => generateStyleSheets().map((sheet) =>
  Object.keys(sheet).some((selector) => selector.includes('dark')) ? { '@media screen': sheet } : sheet)
