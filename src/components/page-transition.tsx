"use client";

import { usePathname } from "next/navigation";

/**
 * Memaksa konten halaman remount tiap pindah rute (key = pathname), supaya
 * animasi CSS `.page-enter` (globals.css) terputar ulang setiap navigasi.
 * Client component-nya sekecil mungkin — hanya membaca pathname, tidak
 * membungkus logic apa pun, jadi tidak menambah beban ke halaman server.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  );
}
