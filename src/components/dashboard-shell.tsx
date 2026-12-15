"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, LogOut } from "lucide-react";
import { Sidebar } from "@/components/sidebar";
import { PageTransition } from "@/components/page-transition";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";
import type { Division, UserRole } from "@/types/database";

const roleLabels: Record<UserRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  kesantrian: "Kesantrian",
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

const iconButton =
  "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Kerangka dasbor responsif: sidebar melayang di desktop (lg+), menjadi
 * drawer lewat tombol hamburger di tablet & hp. Satu client component
 * supaya state buka/tutup drawer dipakai bersama tombol dan panelnya.
 */
export function DashboardShell({
  role,
  divisions,
  fullName,
  logoutAction,
  children,
}: {
  role: UserRole;
  divisions: Division[];
  fullName: string;
  logoutAction: (formData: FormData) => void;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  // Tutup drawer otomatis tiap pindah halaman.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Esc menutup drawer, seperti panel lain di aplikasi.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  return (
    // h-dvh, bukan h-screen: di HP 100vh lebih tinggi dari layar yang
    // terlihat saat bilah alamat tampil, sehingga isi paling bawah tertutup.
    <div className="flex h-screen h-dvh overflow-hidden bg-background">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-[272px] shrink-0 p-3 transition-transform duration-200 ease-out lg:static lg:z-auto lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="h-full overflow-hidden rounded-[1.5rem] border border-border bg-card shadow-[0_1px_2px_rgb(16_24_20/0.04)] dark:shadow-none">
          <Sidebar
            role={role}
            divisions={divisions}
            onNavigate={() => setMobileOpen(false)}
            onClose={() => setMobileOpen(false)}
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-[68px] shrink-0 items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
          <button
            type="button"
            className={cn(iconButton, "lg:hidden")}
            aria-label="Buka menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-[18px] w-[18px]" />
          </button>

          <div className="flex-1" />

          <ThemeToggle />

          {/* Profil ringkas — nama & role disembunyikan di layar sempit */}
          <div className="flex min-w-0 items-center gap-2.5 rounded-full border border-border bg-card py-1 pl-1 pr-1 sm:pr-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              {initials(fullName)}
            </span>
            <div className="hidden min-w-0 leading-tight sm:block">
              <p className="max-w-[160px] truncate text-sm font-semibold">{fullName}</p>
              <p className="truncate text-[11px] text-muted-foreground">{roleLabels[role]}</p>
            </div>
          </div>

          <form action={logoutAction}>
            <button type="submit" className={iconButton} aria-label="Keluar" title="Keluar">
              <LogOut className="h-[18px] w-[18px]" />
            </button>
          </form>
        </header>

        <main className="flex-1 overflow-auto px-3 pb-10 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1440px]">
            <PageTransition>{children}</PageTransition>
          </div>
        </main>
      </div>
    </div>
  );
}
