import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        campus: {
          50: "#eff4fa",
          100: "#dce6f2",
          200: "#bfd2e8",
          500: "#2b5b8c",
          600: "#1e4570",
          700: "#163558",
          800: "#102742",
          900: "#0b1c30",
        },
        gold: {
          50: "#fdf8ed",
          100: "#f9edc9",
          500: "#c9921d",
          600: "#a87612",
        },
      },
    },
  },
  plugins: [],
};
export default config;
