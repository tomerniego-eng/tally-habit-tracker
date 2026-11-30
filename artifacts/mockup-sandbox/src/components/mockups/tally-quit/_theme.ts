// Tally palette: warm paper + lagoon teal (light), deep tidepool ink (dark).
const colors = {
  light: {
    text: '#1F2A2A', tint: '#2E6B65',
    background: '#F4EFE6', foreground: '#1F2A2A',
    card: '#FFFBF4', cardForeground: '#1F2A2A',
    primary: '#2E6B65', primaryForeground: '#FFFBF4',
    secondary: '#E9E2D3', secondaryForeground: '#2A3836',
    muted: '#ECE5D7', mutedForeground: '#6E736D',
    accent: '#F3DDB8', accentForeground: '#5B3F12',
    destructive: '#B5483A', destructiveForeground: '#FFFBF4',
    border: '#E3DAC8', input: '#E3DAC8',
    success: '#4E9A74', warning: '#D9922E',
  },
  dark: {
    text: '#EDE8DC', tint: '#7FCBB9',
    background: '#0F1819', foreground: '#EDE8DC',
    card: '#172425', cardForeground: '#EDE8DC',
    primary: '#7FCBB9', primaryForeground: '#0F1819',
    secondary: '#1F3031', secondaryForeground: '#EDE8DC',
    muted: '#1C2C2D', mutedForeground: '#93A39E',
    accent: '#3A2F1A', accentForeground: '#F3DDB8',
    destructive: '#E58A7B', destructiveForeground: '#0F1819',
    border: '#263838', input: '#263838',
    success: '#7FCBA0', warning: '#E8AE5A',
  },
  radius: 22,
};
export const HABIT_COLORS = ['#E2725B', '#E8A33D', '#B8B94A', '#6BAE75', '#3FA796', '#4C9BC9', '#6F7FD6', '#9A6FC9', '#C96FA6', '#D9666E', '#8B7355', '#5E8C8A'];
export default colors;

export const useColors=()=>({...((new URLSearchParams(window.location.search).get('theme')==='dark')?colors.dark:colors.light),radius:colors.radius});
