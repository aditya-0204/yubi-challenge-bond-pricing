/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/client/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17233b",
        paper: "#f5f7fa",
        accent: "#176b60",
      },
      boxShadow: {
        panel: "0 12px 34px rgba(23, 35, 59, 0.07)",
      },
    },
  },
  plugins: [],
};
