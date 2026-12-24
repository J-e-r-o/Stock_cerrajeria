import { createTheme } from '@mui/material/styles'

export const brand = {
  navy: '#295073',
  ink: '#1F1F21',
  slate: '#474E56',
  lime: '#E3FC02',
  cyan: '#00FCED',
}

const heading = {
  fontFamily: '"Oswald Variable", sans-serif',
  fontWeight: 500,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
} as const

export const theme = createTheme({
  palette: {
    primary: { main: brand.navy, contrastText: '#fff' },
    secondary: { main: brand.slate, contrastText: '#fff' },
    text: { primary: brand.ink },
    background: { default: '#F3F5F7', paper: '#fff' },
    divider: '#DDE3E9',
  },
  shape: { borderRadius: 0 },
  typography: {
    fontFamily: '"Figtree Variable", sans-serif',
    fontWeightRegular: 500,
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
    MuiButton: {
      defaultProps: { disableElevation: true },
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
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        outlined: ({ theme }) => ({ borderColor: theme.palette.divider }),
      },
    },
  },
})
