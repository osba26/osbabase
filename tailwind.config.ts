import type { Config } from "tailwindcss";

/** Warna dari CSS variable (globals.css) supaya mode terang/gelap cukup ganti variabel. */
const token = (name: string) => `hsl(var(--${name}) / <alpha-value>)`;

const config: Config = {
  // Mode malam dikendalikan class `dark` di <html> (lihat theme-toggle.tsx),
  // bukan otomatis mengikuti OS — supaya pilihan pengguna tersimpan.
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        border: token("border"),
        input: token("input"),
        ring: token("ring"),
        background: token("background"),
        foreground: token("foreground"),
        card: { DEFAULT: token("card"), foreground: token("card-foreground") },
        primary: { DEFAULT: token("primary"), foreground: token("primary-foreground") },
        secondary: {
          DEFAULT: token("secondary"),
          foreground: token("secondary-foreground"),
        },
        muted: { DEFAULT: token("muted"), foreground: token("muted-foreground") },
        accent: { DEFAULT: token("accent"), foreground: token("accent-foreground") },
        destructive: {
          DEFAULT: token("destructive"),
          foreground: token("destructive-foreground"),
        },
      },
      // Warna garis bawaan untuk `border`, `border-b`, `divide-y` yang ditulis
      // tanpa warna (dipakai di semua baris tabel). Tanpa ini Tailwind memakai
      // abu terang tetap (gray-200) yang menyilaukan di mode malam.
      borderColor: {
        DEFAULT: "hsl(var(--border))",
      },
      borderRadius: {
        "4xl": "2rem",
      },
    },
  },
  plugins: [],
};

export default config;
