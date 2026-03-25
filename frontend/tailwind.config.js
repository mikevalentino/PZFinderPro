/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        surface: { DEFAULT: "#1a1a2e", light: "#232345", lighter: "#2d2d55" },
        brand: { DEFAULT: "#0ea5e9", dim: "#0284c7", glow: "#38bdf8" },
        success: { DEFAULT: "#22c55e", dim: "#15803d" },
        warn: "#f59e0b",
      },
    },
  },
  plugins: [],
};
