import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Harus berada di src/ (sejajar dengan src/app). Dulu file ini ada di root
 * proyek, dan Next.js mengabaikannya karena proyek memakai folder src — jadi
 * middleware tidak pernah jalan. Akibatnya token sesi Supabase tidak pernah
 * diperbarui dan pengguna terlempar ke halaman login setiap kali tokennya
 * kedaluwarsa (±1 jam).
 */
export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Cocokkan semua rute kecuali:
     * - _next/static, _next/image, favicon, file gambar/aset statis
     * - api/sheets & api/cron: dipanggil Apps Script dan cron Vercel tanpa
     *   sesi login; keduanya punya autentikasi sendiri (token / CRON_SECRET).
     */
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|api/sheets|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ttf)$).*)",
  ],
};
