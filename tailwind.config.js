/** @type {import('tailwindcss').Config} */
module.exports = {
  // Scan root App.js and all files inside src/
  content: [
    './App.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        brandDark: '#0F172A',
        brandCoral: '#F97316',
        offWhite: '#F8F7F4',
        pureBlack: '#000000',
      },
    },
  },
  plugins: [],
};