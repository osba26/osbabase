import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { User, UserRole } from "@/types/database";

/**
 * Ambil profil pengguna dari public.users; redirect ke /login bila tidak ada.
 *
 * Dibungkus `cache()` React: layout dan halaman sama-sama memanggilnya, dan
 * tanpa cache setiap navigasi melakukan pengecekan sesi + query profil dua
 * kali ke Supabase. Cache ini hanya berlaku dalam satu permintaan.
 */
export const requireUser = cache(async (): Promise<User> => {
  // Cek sesi login lewat cookie (anon client).
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Baca profil lewat admin client agar lolos RLS.
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("users")
    .select("*, divisions(*)")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/login");

  return profile as User;
});

export async function requireRole(allowed: UserRole[]): Promise<User> {
  const profile = await requireUser();
  if (!allowed.includes(profile.role)) redirect("/dashboard");
  return profile;
}

/** super_admin & admin boleh menulis data operasional. */
export function canWriteData(role: UserRole): boolean {
  return role === "super_admin" || role === "admin";
}

/** Keuangan dibatasi ke super_admin & admin. */
export function canWriteFinance(role: UserRole): boolean {
  return role === "super_admin" || role === "admin";
}

export function isSuperAdmin(role: UserRole): boolean {
  return role === "super_admin";
}
