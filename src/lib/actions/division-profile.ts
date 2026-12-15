"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";

const BUCKET = "division-photos";

/** Batas ukuran foto profil. Dijaga di server, bukan hanya `accept` di input:
 *  atribut HTML bisa dilewati dengan mengirim form langsung. */
const MAKS_BYTE = 2 * 1024 * 1024;

const TIPE_DIIZINKAN = ["image/jpeg", "image/png", "image/webp"];

const profilSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1, "Nama qism wajib diisi"),
  slug: z
    .string()
    .trim()
    .min(1)
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung"),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Warna harus berformat #rrggbb"),
  description: z.string().trim().max(500).optional(),
  criteria: z.string().trim().max(2000).optional(),
});

export interface HasilProfil {
  ok: boolean;
  pesan: string;
}

/**
 * Simpan profil qism sekaligus foto (kalau ada yang diunggah).
 *
 * Mengembalikan pesan alih-alih melempar: kesalahan pengisian di sini adalah
 * hal biasa (ukuran foto, format warna), dan `throw` di server action akan
 * membuang seluruh halaman ke layar "Application error" — pengguna kehilangan
 * apa yang sudah diketik tanpa tahu bagian mana yang salah.
 */
export async function saveDivisionProfile(
  _prev: HasilProfil | null,
  formData: FormData
): Promise<HasilProfil> {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = profilSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    slug: formData.get("slug"),
    color: formData.get("color"),
    description: formData.get("description") ?? undefined,
    criteria: formData.get("criteria") ?? undefined,
  });

  if (!parsed.success) {
    return { ok: false, pesan: parsed.error.errors[0]?.message ?? "Isian tidak valid" };
  }
  const data = parsed.data;

  // Slug dipakai di URL /divisi/[slug]; bentrok akan membuat satu qism tidak
  // bisa dibuka sama sekali, jadi ditolak sebelum menyentuh baris mana pun.
  const { data: bentrok } = await supabase
    .from("divisions")
    .select("id")
    .eq("slug", data.slug)
    .neq("id", data.id)
    .maybeSingle();
  if (bentrok) {
    return { ok: false, pesan: `Slug "${data.slug}" sudah dipakai qism lain` };
  }

  let photoUrl: string | undefined;
  const foto = formData.get("photo");

  if (foto instanceof File && foto.size > 0) {
    if (!TIPE_DIIZINKAN.includes(foto.type)) {
      return { ok: false, pesan: "Foto harus JPG, PNG, atau WebP" };
    }
    if (foto.size > MAKS_BYTE) {
      return {
        ok: false,
        pesan: `Foto maksimal 2 MB (yang diunggah ${(foto.size / 1024 / 1024).toFixed(1)} MB)`,
      };
    }

    const ext = foto.type === "image/png" ? "png" : foto.type === "image/webp" ? "webp" : "jpg";
    // Nama berstempel waktu supaya URL lama tidak dipakai ulang — kalau nama
    // file tetap, peramban menampilkan foto lama dari cache setelah diganti.
    const path = `${data.id}/${Date.now()}.${ext}`;

    const { error: gagalUnggah } = await supabase.storage
      .from(BUCKET)
      .upload(path, foto, { contentType: foto.type, upsert: true });

    if (gagalUnggah) {
      return { ok: false, pesan: `Foto gagal diunggah: ${gagalUnggah.message}` };
    }

    photoUrl = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

    // Foto lama dibuang setelah yang baru berhasil naik, bukan sebelumnya:
    // kalau unggahan gagal, qism tetap punya foto.
    const { data: lama } = await supabase
      .from("divisions")
      .select("photo_url")
      .eq("id", data.id)
      .single();
    const pathLama = lama?.photo_url?.split(`/${BUCKET}/`)[1];
    if (pathLama) await supabase.storage.from(BUCKET).remove([pathLama]);
  }

  const { error } = await supabase
    .from("divisions")
    .update({
      name: data.name,
      slug: data.slug,
      color: data.color,
      description: data.description || null,
      criteria: data.criteria || null,
      ...(photoUrl ? { photo_url: photoUrl } : {}),
    })
    .eq("id", data.id);

  if (error) return { ok: false, pesan: error.message };

  revalidatePath("/divisi", "layout");
  revalidatePath("/pengaturan");
  return { ok: true, pesan: "Profil qism tersimpan" };
}

/** Hapus foto profil, kembali ke inisial nama. */
export async function deleteDivisionPhoto(formData: FormData): Promise<void> {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const id = formData.get("id") as string;
  const { data: div } = await supabase
    .from("divisions")
    .select("photo_url")
    .eq("id", id)
    .single();

  const path = div?.photo_url?.split(`/${BUCKET}/`)[1];
  if (path) await supabase.storage.from(BUCKET).remove([path]);

  await supabase.from("divisions").update({ photo_url: null }).eq("id", id);
  revalidatePath("/divisi", "layout");
}
