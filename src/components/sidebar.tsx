"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { Division, UserRole } from "@/types/database";
import {
  LayoutDashboard,
  GraduationCap,
  AlertTriangle,
  Wallet,
  Package,
  ClipboardList,
  FileText,
  Activity,
  ShieldCheck,
  ScrollText,
  Settings,
  ChevronDown,
  BarChart3,
  Archive,
  Sheet,
  X,
  type LucideIcon,
} from "lucide-react";

const WRITERS = ["super_admin", "admin"] as UserRole[];

type NavItem = { href: string; label: string; icon: LucideIcon; roles: UserRole[] | null };

/** Dua kelompok, urutan item tetap sama seperti sebelumnya supaya pengguna tidak tersesat. */
const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Menu",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: null },
      { href: "/santri", label: "Data Santri", icon: GraduationCap, roles: WRITERS },
      { href: "/pelanggaran", label: "Pelanggaran Santri", icon: AlertTriangle, roles: null },
      { href: "/statistik", label: "Statistik", icon: BarChart3, roles: null },
      { href: "/batas-pelanggaran", label: "Batas Pelanggaran", icon: ShieldCheck, roles: null },
      { href: "/program-kerja", label: "Program Kerja", icon: ClipboardList, roles: null },
      { href: "/inventaris", label: "Inventaris", icon: Package, roles: null },
      { href: "/keuangan", label: "Keuangan", icon: Wallet, roles: null },
      { href: "/laporan", label: "Laporan", icon: FileText, roles: null },
      { href: "/arsip", label: "Arsip", icon: Archive, roles: null },
    ],
  },
  {
    title: "Sistem",
    items: [
      { href: "/health-check", label: "Health Check", icon: Activity, roles: ["super_admin"] },
      { href: "/audit-log", label: "Audit Log", icon: ScrollText, roles: ["super_admin"] },
      { href: "/integrasi-sheet", label: "Integrasi Sheet", icon: Sheet, roles: WRITERS },
      { href: "/pengaturan", label: "Pengaturan", icon: Settings, roles: ["super_admin"] },
    ],
  },
];

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-3 pb-1.5 pt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
      {children}
    </p>
  );
}

export function Sidebar({
  role,
  divisions,
  onNavigate,
  onClose,
}: {
  role: UserRole;
  divisions: Division[];
  /** Dipanggil tiap link diklik — dipakai untuk menutup drawer di mobile. */
  onNavigate?: () => void;
  /** Tombol tutup (hanya tampil di mobile/tablet). */
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const [divOpen, setDivOpen] = useState(true);

  return (
    <nav className="flex h-full flex-col">
      {/* Merek */}
      <div className="flex items-center gap-3 px-4 pb-2 pt-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-base font-bold text-primary-foreground">
          O
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold tracking-tight">OSBABASE</p>
          {/* Boleh terlipat 2 baris: dipotong "Babussal…" terlihat tidak rapi. */}
          <p className="text-[11px] leading-tight text-muted-foreground">
            Organisasi Santri Babussalam
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((i) => i.roles === null || i.roles.includes(role));
          if (items.length === 0) return null;
          return (
            <div key={group.title}>
              <SectionLabel>{group.title}</SectionLabel>
              <div className="flex flex-col gap-0.5">
                {items.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "group flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150",
                        isActive
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      <item.icon
                        className={cn(
                          "h-[18px] w-[18px] shrink-0",
                          !isActive && "text-muted-foreground group-hover:text-foreground"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}

        {divisions.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setDivOpen((v) => !v)}
              aria-expanded={divOpen}
              className="flex w-full items-center justify-between rounded-lg px-3 pb-1.5 pt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground hover:text-foreground"
            >
              Divisi
              <ChevronDown
                className={cn("h-3.5 w-3.5 transition-transform", divOpen && "rotate-180")}
              />
            </button>
            {divOpen && (
              <div className="flex flex-col gap-0.5">
                {divisions.map((d) => {
                  const href = `/divisi/${d.slug}`;
                  const isActive = pathname === href;
                  return (
                    <Link
                      key={d.id}
                      href={href}
                      onClick={onNavigate}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors duration-150",
                        isActive
                          ? "bg-accent font-semibold text-accent-foreground"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      <span
                        className="ml-1 h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: d.color }}
                      />
                      <span className="truncate">{d.name}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
