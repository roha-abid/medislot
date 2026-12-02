/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#eefbf6', 100: '#d5f5e7', 500: '#12a56f', 600: '#0d8a5d', 700: '#0b6f4c' },
      },
    },
  },
  plugins: [],
};
