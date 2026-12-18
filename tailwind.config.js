/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class', // default to dark; app forces 'dark' class on <html>
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: '#020617',      // slate-950
        surface: '#0f172a',     // slate-900
        'surface-raised': '#1e293b', // slate-800
      },
      boxShadow: {
        glow: '0 0 24px -4px rgba(99,102,241,0.55)',
        'glow-lg': '0 0 40px -8px rgba(99,102,241,0.5)',
      },
      backdropBlur: {
        xs: '2px',
      },
      keyframes: {
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '25%': { transform: 'translateX(-4px)' },
          '75%': { transform: 'translateX(4px)' },
        },
      },
      animation: {
        shake: 'shake 0.3s ease-in-out',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
