import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      screens: { short: { raw: "(max-height: 820px)" } },
      colors: {
        ink: { DEFAULT: "#0B1426", 2: "#5A6578", 3: "#97A0AF" },
        navy: { DEFAULT: "#1B2A4A", dark: "#121D33" },
        fjord: { DEFAULT: "#336699", soft: "#E4EEF8" },
        ok: { DEFAULT: "#1F9D55", soft: "#E3F5EA" },
        warn: { DEFAULT: "#C2570A", soft: "#FDEEDF" },
        danger: { DEFAULT: "#D92D20", soft: "#FDECEA" },
        brand: { DEFAULT: "#1B2A4A", dark: "#121D33", light: "#336699" },
      },
      fontFamily: { sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"] },
      boxShadow: {
        glass: "0 1px 2px rgba(27,42,74,.05), 0 14px 36px -10px rgba(27,42,74,.16)",
        lift: "0 10px 24px -8px rgba(27,42,74,.55)",
      },
    },
  },
  plugins: [],
};
export default config;
