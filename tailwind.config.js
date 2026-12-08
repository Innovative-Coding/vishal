/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],

  theme: {
    extend: {

      colors: {
        primary: "#2563eb",
        accent: "#16a34a",
        emotion: "#f3e8ff",

        glass: "rgba(255,255,255,0.6)",
        glassBorder: "rgba(255,255,255,0.3)"
      },

      boxShadow: {
        soft: "0 10px 30px rgba(0,0,0,0.08)",
        glow: "0 0 25px rgba(37,99,235,0.4)"
      },

      backdropBlur: {
        xs: "2px"
      },

      borderRadius: {
        xl: "1rem",
        "2xl": "1.5rem"
      }

    }
  },

  plugins: []
}