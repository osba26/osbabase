/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Jangan umumkan framework & versi server ke pengunjung.
  poweredByHeader: false,
  // Header keamanan untuk semua halaman & API.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Web tidak boleh ditanam di <iframe> situs lain (clickjacking).
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
          // Browser tidak boleh menebak jenis berkas (mis. teks dijalankan sebagai skrip).
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Alamat lengkap (berisi ?bulan=, token, dll.) tidak dikirim ke situs lain.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          // Sistem internal berisi data santri: jangan diindeks mesin pencari.
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
    ];
  },
  // @react-pdf/renderer punya dependensi native (fontkit, dll) — jangan di-bundle
  // oleh webpack agar PDF dapat di-generate di server tanpa error.
  experimental: {
    // Halaman data dibaca ulang setiap kali dibuka (bawaan Next 14: memakai
    // salinan lama hingga 30 detik). Tanpa ini, data yang baru disimpan atau
    // periode yang baru dipilih bisa belum tampil saat pindah halaman.
    staleTimes: { dynamic: 0 },
    serverComponentsExternalPackages: ["@react-pdf/renderer", "fontkit"],
    // Font PDF dibaca dari disk saat render (lib/pdf/report-document.tsx).
    // Tanpa ini berkas .ttf tidak ikut terunggah ke fungsi Vercel.
    outputFileTracingIncludes: {
      "/api/laporan": ["./src/lib/pdf/fonts/**/*"],
      "/api/arsip/[id]": ["./src/lib/pdf/fonts/**/*"],
    },
  },
};

export default nextConfig;
