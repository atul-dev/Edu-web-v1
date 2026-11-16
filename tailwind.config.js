/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // FLUID TYPE SCALE — clamp(min, preferred, max) for smooth scaling
      fontSize: {
        'fluid-xs':   ['clamp(0.72rem, 0.66rem + 0.30vw, 0.86rem)', { lineHeight: '1.5' }],
        'fluid-sm':   ['clamp(0.85rem, 0.78rem + 0.35vw, 1.00rem)', { lineHeight: '1.55' }],
        'fluid-base': ['clamp(1.00rem, 0.92rem + 0.45vw, 1.20rem)', { lineHeight: '1.6' }],
        'fluid-lg':   ['clamp(1.20rem, 1.05rem + 0.75vw, 1.55rem)', { lineHeight: '1.35' }],
        'fluid-xl':   ['clamp(1.50rem, 1.25rem + 1.30vw, 2.10rem)', { lineHeight: '1.2' }],
        'fluid-2xl':  ['clamp(1.90rem, 1.50rem + 2.10vw, 2.90rem)', { lineHeight: '1.12' }],
        'fluid-3xl':  ['clamp(2.10rem, 1.60rem + 2.60vw, 3.40rem)', { lineHeight: '1.08' }],
      },
      fontFamily: {
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'ui-serif', 'Georgia', 'serif'],
      },
      keyframes: {
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};