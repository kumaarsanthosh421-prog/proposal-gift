/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        wine: {
          950: '#14040a',
          900: '#1f0710',
          800: '#350a1b',
          700: '#4f1028',
        },
        blush: {
          100: '#fff1f3',
          200: '#ffe0e6',
          300: '#fda4af',
          400: '#fb7185',
        },
        gold: {
          200: '#fae8c8',
          300: '#f5d08a',
          400: '#e6b96e',
          500: '#c99748',
        },
      },
      fontFamily: {
        script: ['"Dancing Script"', 'cursive'],
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Poppins"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 40px rgba(244, 63, 94, 0.25)',
        gold: '0 0 30px rgba(245, 208, 138, 0.2)',
      },
    },
  },
  plugins: [],
}
