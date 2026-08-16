/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Layered near-black charcoal surfaces
        base: '#111111',
        surface: '#181818',
        elevated: '#1f1f1f',
        inset: '#0b0b0b',
        overlay: '#0a0a0aee',
        border: {
          DEFAULT: '#2a2a2a',
          subtle: '#232323',
          strong: '#3a3a3a',
        },
        ink: {
          primary: '#e9e7e3',
          secondary: '#9c9a95',
          muted: '#68665f',
          disabled: '#454440',
        },
        accent: {
          DEFAULT: '#c9974a',
          hover: '#dcaa5c',
          muted: '#8a6b3a',
          wash: '#c9974a1a',
        },
        danger: {
          DEFAULT: '#c1544c',
          hover: '#d16860',
        },
        channel: {
          red: '#e0665f',
          green: '#6bbf7b',
          blue: '#5f9ee0',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.01em' }],
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '6px',
        md: '8px',
      },
      boxShadow: {
        panel: '0 1px 0 0 rgba(255,255,255,0.03) inset, 0 8px 24px -12px rgba(0,0,0,0.6)',
        pop: '0 12px 32px -8px rgba(0,0,0,0.55)',
      },
      transitionTimingFunction: {
        editorial: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
