import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // The names are older than the colours: "electric" is the burgundy brand colour, "violet" its lighter copper-rose partner.
        midnight: { 950: "#120509", 900: "#1b0a10", 850: "#220d14", 800: "#2e131c", 700: "#47202c", 600: "#5e2c3b" },
        electric: { 300: "#f0a9b6", 400: "#dd7386", 500: "#b83a55", 600: "#8f2340", 700: "#6e1730" },
        violet: { 300: "#f1cdbb", 400: "#e0a184", 500: "#b0614a", 600: "#8f4a36", 700: "#743a2a" },
        phy: "#0e94c9",
        chem: "#12a070",
        math: "#8a6fe0",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: { xl2: "1.25rem" },
    },
  },
  plugins: [],
};
export default config;
