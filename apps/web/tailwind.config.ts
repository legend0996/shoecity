import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: { extend: { colors: { brand: { 100: "#fde8d1", 500: "#ef8f32", 700: "#c86914" } }, boxShadow: { soft: "0 20px 50px rgba(0,0,0,0.08)" } } },
  plugins: []
} satisfies Config;
