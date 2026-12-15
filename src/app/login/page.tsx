import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ForceLightTheme } from "@/components/force-light-theme";
import { login } from "./actions";
import { BarChart3, ShieldCheck, FileText } from "lucide-react";

const FEATURES = [
  { icon: BarChart3, text: "Statistik pelanggaran, kinerja, dan keuangan dalam satu tempat" },
  { icon: FileText, text: "Laporan bulanan PDF otomatis siap dicetak" },
  { icon: ShieldCheck, text: "Akses berlapis sesuai peran pengurus" },
];

/**
 * Dijalankan saat HTML diparse — sebelum halaman tergambar — supaya halaman
 * login tidak berkedip gelap dulu bagi pengguna yang memilih mode malam.
 * `ForceLightTheme` di bawah yang memasang kembali mode malam saat halaman
 * ini ditinggalkan.
 */
const forceLight = `document.documentElement.classList.remove('dark');`;

export default function LoginPage({
  searchParams,
}: {
  searchParams: { error?: string };
}) {
  return (
    <div className="relative flex min-h-screen min-h-dvh bg-background">
      <script dangerouslySetInnerHTML={{ __html: forceLight }} />
      <ForceLightTheme />

      {/* Panel merek — hanya di layar lebar */}
      <div className="relative hidden w-[46%] overflow-hidden p-4 lg:block">
        <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[2rem] bg-secondary p-10 text-secondary-foreground">
          {/* Dekorasi lingkaran lembut */}
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-background/25" />
          <div className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-background/15" />

          <div className="relative flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-background text-lg font-bold text-primary">
              O
            </span>
            <span className="text-lg font-bold tracking-tight">OSBABASE</span>
          </div>

          <div className="relative max-w-md">
            <h2 className="text-4xl font-semibold leading-tight tracking-tight">
              Kelola organisasi santri dengan lebih rapi.
            </h2>
            <ul className="mt-8 space-y-4">
              {FEATURES.map((f) => (
                <li key={f.text} className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background/55">
                    <f.icon className="h-4 w-4" />
                  </span>
                  <span className="pt-2 text-sm leading-snug opacity-90">{f.text}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="relative text-xs opacity-80">Organisasi Santri Babussalam</p>
        </div>
      </div>

      {/* Form */}
      <div className="flex flex-1 items-center justify-center p-5">
        <div className="pop-in w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
              O
            </span>
            <span className="text-lg font-bold tracking-tight">OSBABASE</span>
          </div>

          <h1 className="text-3xl font-semibold tracking-tight">Masuk</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Masuk ke sistem informasi manajemen OSBA.
          </p>

          {searchParams.error && (
            <div
              role="alert"
              className="mt-6 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {searchParams.error}
            </div>
          )}

          <form action={login} className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="identifier">Username atau Email</Label>
              <Input
                id="identifier"
                name="identifier"
                type="text"
                placeholder="username"
                autoComplete="username"
                className="h-11"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <PasswordInput id="password" name="password" className="h-11" required />
            </div>
            <Button type="submit" size="lg" className="w-full">
              Masuk
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
