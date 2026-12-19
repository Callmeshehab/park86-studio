/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        // Primary interface font: Patrick Hand
        sans: ['"Patrick Hand"', 'cursive', 'system-ui', 'sans-serif'],
        // Main headings & selective decorative chalk titles: Chalkduster (+ Fredericka fallback on Windows)
        chalkduster: ['"Chalkduster"', '"Fredericka the Great"', '"Patrick Hand"', 'cursive'],
        // Sensor readings, numerical measurements & technical values: Kalam
        kalam: ['"Kalam"', '"Patrick Hand"', 'cursive'],
        // Legacy aliases harmonized to the new hierarchy
        chalk: ['"Patrick Hand"', 'cursive', 'sans-serif'],
        hand: ['"Kalam"', '"Patrick Hand"', 'cursive', 'sans-serif'],
        // Code editor & assembly source
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      colors: {
        apple: {
          canvas: '#F6F4EE',
          surface: '#FCFBF8',
          darkCanvas: '#12151C',
          darkSurface: '#191D26',
          blue: '#7CC4FA',
          emerald: '#7BE3B5',
          amber: '#FDE08D',
          crimson: '#FF8B7B',
        },
        chalk: {
          warm: '#F4F1E8',
          muted: '#B4B0A4',
          cyan: '#7CC4FA',
          green: '#7BE3B5',
          yellow: '#FDE08D',
          red: '#FF8B7B',
        },
      },
      boxShadow: {
        apple: '0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 24px rgba(0, 0, 0, 0.04)',
        'apple-lg': '0 2px 6px rgba(0, 0, 0, 0.05), 0 18px 40px rgba(0, 0, 0, 0.07)',
        'apple-dark': '0 1px 2px rgba(0, 0, 0, 0.4), 0 12px 32px rgba(0, 0, 0, 0.35)',
      },
    },
  },
  plugins: [],
};
