/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        vanta: {
          void: '#040407',
          obsidian: '#08090f',
          surface: '#0d0f18',
          elevated: '#141724',
          ink: '#f3f6fc',
          muted: '#8b94ab',
          faint: '#565e73',
        },
        aether: {
          accent: 'rgb(var(--aether-accent-rgb) / <alpha-value>)',
          secondary: 'rgb(var(--aether-secondary-rgb) / <alpha-value>)',
        },
      },
      boxShadow: {
        obsidian: '0 24px 64px -20px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255,255,255,0.06)',
        glow: '0 0 0 1px rgb(var(--aether-accent-rgb) / 0.28), 0 0 32px -8px rgb(var(--aether-accent-rgb) / 0.35)',
      },
    },
  },
  plugins: [],
};
