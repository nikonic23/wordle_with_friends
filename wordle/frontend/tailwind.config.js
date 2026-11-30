/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: { correct: '#538d4e', present: '#b59f3b' },
      fontFamily: { sans: ['"Trebuchet MS"', '"Segoe UI"', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
