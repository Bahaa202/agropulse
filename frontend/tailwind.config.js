/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        madar: {
          navy: '#061124',
          surface: '#0a1930',
          card: '#0d223f',
          border: '#19395f',
          orbit: '#0ea5e9',
          deepblue: '#02457a',
          leaf: '#22c55e',
          glow: '#4ade80',
        },
      },
      boxShadow: {
        'madar-glow': '0 0 22px rgba(34, 197, 94, 0.32)',
        'orbit-glow': '0 0 20px rgba(14, 165, 233, 0.25)',
      },
    },
  },
  plugins: [],
};
