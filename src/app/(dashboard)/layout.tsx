import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logout } from "@/app/login/actions";
import { DashboardShell } from "@/components/dashboard-shell";
import type { Division } from "@/types/database";

/**
 * Server action di halaman-halaman ini ikut mendorong data ke Google Sheet,
 * dan Apps Script kadang butuh beberapa detik. Batas bawaan 10 detik pernah
 * terlampaui saat menyimpan data divisi — pengguna dapat "Application error"
 * padahal datanya sudah masuk. Push sendiri sudah dibatasi 5 detik
 * (`BUDGET_MS` di lib/sheets/push.ts); angka ini kelonggaran di atasnya,
 * bukan izin untuk menggantung lama.
 */
export const maxDuration = 30;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Paralel: cek sesi dan daftar divisi tidak saling bergantung. Bila sesi
  // tidak valid, requireUser() redirect sebelum daftar divisi dipakai.
  const [profile, { data: divisions }] = await Promise.all([
    requireUser(),
    createAdminClient().from("divisions").select("*").order("name"),
  ]);

  return (
    <DashboardShell
      role={profile.role}
      divisions={(divisions ?? []) as Division[]}
      fullName={profile.full_name}
      logoutAction={logout}
    >
      {children}
    </DashboardShell>
  );
}
