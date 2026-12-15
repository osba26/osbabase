import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "OSBABASE",
  description: "Sistem informasi manajemen Organisasi Santri Babussalam",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5eedd" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0d0c" },
  ],
};

/**
 * Dijalankan sebelum halaman tergambar: pasang class `dark` sesuai pilihan
 * tersimpan (atau pengaturan OS bila belum pernah memilih). Kalau ini
 * dilakukan setelah React hydrate, mode malam akan berkedip putih dulu.
 * `theme-ready` baru dipasang setelah frame pertama supaya transisi warna
 * tidak ikut berjalan saat halaman dimuat.
 */
const themeInit = `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;var r=document.documentElement;if(d)r.classList.add('dark');requestAnimationFrame(function(){requestAnimationFrame(function(){r.classList.add('theme-ready')})})}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: class `dark` sengaja dipasang skrip di atas
    // sebelum React berjalan, jadi beda class di <html> ini memang disengaja.
    <html lang="id" className={sans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
