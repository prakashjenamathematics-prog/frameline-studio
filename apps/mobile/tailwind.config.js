/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.tsx', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: '#121214',
          surface: '#1B1B1F',
          panel: '#242429',
          border: '#2E2E35',
          text: '#F4F4F5',
          secondary: '#A1A1AA',
          muted: '#71717A',
          blue: '#2563EB',
          playhead: '#EF4444',
        },
      },
    },
  },
  plugins: [],
};
