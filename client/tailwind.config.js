/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    fontFamily: {
      display: ['Georgia', 'Cambria', '"Times New Roman"', 'serif'],
    },
    extend: {
      colors: {
        navy: {
          950: '#102a43',
          900: '#173b5e',
          800: '#24527a',
        },
      },
      boxShadow: {
        card: '0 2px 10px rgba(15, 42, 68, 0.045)',
      },
    },
  },
  plugins: [],
}
