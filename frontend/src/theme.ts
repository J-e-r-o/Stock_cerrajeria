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

/** What the page's scrollbar takes to fade in or out */
export const BARRA_MS = 200

/** What a dialog takes to open or close */
const DIALOGO_MS = 250

// MUI's menus and dialogs lock the scroll like this
const BLOQUEADA = ':root:has(> body[style*="overflow: hidden"])'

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
        // Dark text: white on this orange does not reach the AA contrast
        warning: { main: '#ED6C02', contrastText: brand.ink },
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
    // The first one only has flags (banderas.css)
    fontFamily: '"Twemoji Country Flags", "Figtree Variable", sans-serif',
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
        ':root': { '--barra': '#7D8894', '--barra-hover': brand.slate },
        '[data-theme="dark"]': { '--barra': '#647382', '--barra-hover': '#A9B4BF' },
        // The bar of the page fades. Registered as a color, because the parts of a scrollbar have no transitions of their own
        '@property --barra-pagina': { syntax: '"<color>"', inherits: 'true', initialValue: 'transparent' },
        ':root[data-barra]': { '--barra-pagina': 'var(--barra)' },
        [`${BLOQUEADA}:root`]: { '--barra-pagina': 'transparent' },
        html: { transition: `--barra-pagina ${BARRA_MS}ms ease-out` },
        // The lock removes the bar: it waits for the fade
        [`${BLOQUEADA} > body`]: { transition: `overflow 0s ${BARRA_MS}ms allow-discrete` },
        // Over the bar too, or a dialog would move when it goes
        '.MuiModal-root': { width: '100vw' },
        '*::-webkit-scrollbar': { width: 12, height: 12 },
        '*::-webkit-scrollbar-track, *::-webkit-scrollbar-corner': { background: 'transparent' },
        // The transparent border leaves a thin bar that is still easy to grab
        '*::-webkit-scrollbar-thumb': {
          background: 'var(--barra)',
          backgroundClip: 'content-box',
          border: '3px solid transparent',
          borderRadius: 6,
          minHeight: 40,
        },
        'html::-webkit-scrollbar-thumb, body::-webkit-scrollbar-thumb': { backgroundColor: 'var(--barra-pagina)' },
        '*::-webkit-scrollbar-thumb:hover, *::-webkit-scrollbar-thumb:active': { backgroundColor: 'var(--barra-hover)' },
        // Firefox. Only there: in Chromium these would turn off the rules above
        '@supports not selector(::-webkit-scrollbar)': {
          '*': { scrollbarWidth: 'thin', scrollbarColor: 'var(--barra) transparent' },
          'html, body': { scrollbarColor: 'var(--barra-pagina) transparent' },
        },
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
      defaultProps: { transitionDuration: DIALOGO_MS },
      styleOverrides: {
        // MUI only fades the container, with this inline style. The window also grows a little, and shrinks when it closes
        container: {
          '@media (prefers-reduced-motion: no-preference)': {
            '& > .MuiDialog-paper': { transition: `transform ${DIALOGO_MS}ms cubic-bezier(0.4, 0, 0.2, 1)` },
            '&[style*="opacity: 0"] > .MuiDialog-paper': { transform: 'scale(0.92)' },
          },
        },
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
      styleOverrides: { root: { '.MuiDialogTitle-root + &': { paddingTop: 20 } } },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: ({ theme }) => ({ padding: '12px 24px', borderTop: `1px solid ${theme.vars.palette.divider}` }),
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          variants: [{
            // MUI's dark one is almost black
            props: { variant: 'standard', severity: 'info' },
            style: ({ theme }) => theme.applyStyles('dark', { backgroundColor: '#173F5F', color: '#D6EAF8' }),
          }],
        },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        // On a dark page MUI's 50% barely shows. Menus and lists have an invisible one, that stays so
        root: ({ theme }) => theme.applyStyles('dark', { '&:not(.MuiBackdrop-invisible)': { backgroundColor: 'rgba(0, 0, 0, 0.7)' } }),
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
