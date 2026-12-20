import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#0A0A0D",
        surface: {
          DEFAULT: "#131318",
          elevated: "#1B1B22",
          hover: "#23232D",
        },
        border: "#2A2A35",
        saffron: {
          DEFAULT: "#FF6B2B",
          50: "#FFF3ED",
          100: "#FFE3D4",
          200: "#FFC3A8",
          300: "#FF9B70",
          400: "#FF7D45",
          500: "#FF6B2B",
          600: "#E85012",
          700: "#C23B0C",
        },
        zomato: "#E23744",
        veg: "#22C55E",
        nonveg: "#EF4444",
        kitchen: {
          new: "#EF4444",
          preparing: "#F59E0B",
          ready: "#22C55E",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      keyframes: {
        "flash-border": {
          "0%, 100%": {
            boxShadow: "0 0 0 0 rgba(239, 68, 68, 0.0)",
            borderColor: "rgba(239, 68, 68, 0.6)",
          },
          "50%": {
            boxShadow: "0 0 28px 6px rgba(239, 68, 68, 0.55)",
            borderColor: "rgba(239, 68, 68, 1)",
          },
        },
        "slide-up": {
          from: { transform: "translateY(100%)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "flash-border": "flash-border 0.9s ease-in-out 4",
        "slide-up": "slide-up 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
        "fade-in": "fade-in 0.2s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
