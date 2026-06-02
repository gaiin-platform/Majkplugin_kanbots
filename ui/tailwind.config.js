const majkTheme = require("@majk/plugin-theme/src/tailwind-preset");
const { nextui } = require("@heroui/theme");

/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [majkTheme],
  plugins: [nextui()],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./node_modules/@heroui/theme/dist/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {},
  },
}
