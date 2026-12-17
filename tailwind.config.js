/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        nyaya: {
          bgLight: '#F8FAFC',
          cardLight: '#FFFFFF',
          textLight: '#0F172A',
          primary: '#1D4ED8',
          saffronLight: '#EA580C',
          emeraldLight: '#059669',
          bgDark: '#0B1120',
          cardDark: '#111827',
          textDark: '#F1F5F9',
          borderDark: '#1E293B',
          saffronDark: '#FB923C',
          emeraldDark: '#34D399',
        },
      },
      fontFamily: {
        sans: [
          '"Inter"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          '"Noto Sans"',
          '"Noto Sans Devanagari"',
          '"Noto Sans Bengali"',
          '"Noto Sans Tamil"',
          '"Noto Sans Telugu"',
          '"Noto Sans Kannada"',
          '"Noto Sans Malayalam"',
          '"Noto Sans Gujarati"',
          '"Noto Sans Gurmukhi"',
          '"Noto Sans Oriya"',
          '"Noto Nastaliq Urdu"',
          'sans-serif',
        ],
      },
      transitionTimingFunction: {
        civic: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
