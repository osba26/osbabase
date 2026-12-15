"use client";

import { useRef, useState } from "react";
// useFormState, bukan useActionState: proyek ini React 18, dan
// useActionState baru ada di React 19 — memakainya membuat formulir mati
// di peramban meski build hanya memberi peringatan.
import { useFormState } from "react-dom";
import { Camera, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  saveDivisionProfile,
  deleteDivisionPhoto,
  type HasilProfil,
} from "@/lib/actions/division-profile";

export interface DivisionProfile {
  id: string;
  name: string;
  slug: string;
  color: string;
  description: string | null;
  criteria: string | null;
  photo_url: string | null;
}

/** Dua huruf dari nama qism — dipakai saat belum ada foto. */
function inisial(nama: string): string {
  return nama
    .replace(/^Divisi\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
}

export function DivisionProfileForm({ division }: { division: DivisionProfile }) {
  const [hasil, formAction] = useFormState<HasilProfil | null, FormData>(
    saveDivisionProfile,
    null
  );
  const [pratinjau, setPratinjau] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const gambar = pratinjau ?? division.photo_url;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Profil Qism</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-5">
          <input type="hidden" name="id" value={division.id} />

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Ganti foto profil qism"
            >
              {gambar ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={gambar}
                  alt={`Foto ${division.name}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span
                  className="flex h-full w-full items-center justify-center text-xl font-bold text-white"
                  style={{ backgroundColor: division.color }}
                >
                  {inisial(division.name)}
                </span>
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                <Camera className="h-5 w-5 text-white" />
              </span>
            </button>

            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium">Foto profil</p>
              <p className="text-xs text-muted-foreground">
                JPG, PNG, atau WebP. Maksimal 2 MB.
              </p>
              {division.photo_url && !pratinjau && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-red-600"
                  formAction={deleteDivisionPhoto}
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" /> Hapus foto
                </Button>
              )}
            </div>

            <input
              ref={fileRef}
              type="file"
              name="photo"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                // Pratinjau dari berkas lokal: pengguna langsung melihat foto
                // mana yang terpilih, tanpa menunggu unggahan selesai.
                setPratinjau(f ? URL.createObjectURL(f) : null);
              }}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Nama Qism</Label>
              <Input id="name" name="name" defaultValue={division.name} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">Slug (alamat halaman)</Label>
              <Input
                id="slug"
                name="slug"
                defaultValue={division.slug}
                pattern="[a-z0-9-]+"
                title="Huruf kecil, angka, dan tanda hubung saja"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="color">Warna</Label>
            <div className="flex items-center gap-3">
              <input
                id="color"
                name="color"
                type="color"
                defaultValue={division.color}
                className="h-10 w-16 cursor-pointer rounded-xl border border-input bg-card p-1"
              />
              <span className="text-xs text-muted-foreground">
                Dipakai untuk lencana dan inisial saat belum ada foto.
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Deskripsi</Label>
            <textarea
              id="description"
              name="description"
              rows={2}
              maxLength={500}
              defaultValue={division.description ?? ""}
              className="block w-full rounded-xl border border-input bg-card p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="criteria">Kriteria Penilaian Anggota</Label>
            <textarea
              id="criteria"
              name="criteria"
              rows={4}
              maxLength={2000}
              defaultValue={division.criteria ?? ""}
              className="block w-full rounded-xl border border-input bg-card p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
            />
            <p className="text-xs text-muted-foreground">Ikut tercetak di laporan bulanan PDF.</p>
          </div>

          {hasil && (
            <p
              role="status"
              className={`rounded-xl p-3 text-sm ${
                hasil.ok
                  ? "bg-green-50 text-green-700"
                  : "border border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {hasil.pesan}
            </p>
          )}

          <SubmitButton type="submit">Simpan Profil</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
