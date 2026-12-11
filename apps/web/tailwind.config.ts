/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: 'var(--fl-bg)',
          surface: 'var(--fl-surface)',
          panel: 'var(--fl-panel)',
          border: 'var(--fl-border)',
          borderSubtle: 'var(--fl-border-subtle)',
          text: 'var(--fl-text)',
          secondary: 'var(--fl-text-secondary)',
          muted: 'var(--fl-text-muted)',
          blue: '#2563EB',
          blueHover: '#1D4ED8',
          playhead: '#EF4444',
          canvas: 'var(--fl-canvas-bg)',
          ruler: 'var(--fl-ruler-bg)',
          track: 'var(--fl-track-bg)',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
