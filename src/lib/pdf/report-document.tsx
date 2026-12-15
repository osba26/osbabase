import React from "react";
import path from "node:path";
import {
  Document,
  Font,
  Page,
  Text,
  View,
  StyleSheet,
  Svg,
  Rect,
  Line,
  Polyline,
  Circle,
  Path,
} from "@react-pdf/renderer";
import * as fontkit from "fontkit";
import type { ReportData } from "@/lib/reports/get-report-data";
import { MONTH_NAMES, MONTH_SHORT } from "@/lib/utils";

/**
 * Font PDF.
 *
 * Font bawaan react-pdf (Helvetica) hanya berisi huruf Latin dasar dan tidak
 * punya versi tebal yang otomatis terpakai: salam berbahasa Arab tercetak
 * sebagai huruf acak, tanda "—" hilang, dan semua `fontWeight: "bold"`
 * diabaikan. Karena itu font Noto ikut disimpan di repo dan didaftarkan di
 * sini. Berkasnya dibaca dari disk saat render, jadi next.config.mjs
 * menyertakannya ke fungsi Vercel lewat `outputFileTracingIncludes`.
 */
const FONT_DIR = path.join(process.cwd(), "src", "lib", "pdf", "fonts");
const SANS = "NotoSans";

Font.register({
  family: SANS,
  fonts: [
    { src: path.join(FONT_DIR, "NotoSans-Regular.ttf") },
    { src: path.join(FONT_DIR, "NotoSans-Bold.ttf"), fontWeight: "bold" },
  ],
});
// Pemenggalan kata otomatis bahasa Inggris memotong kata Indonesia di tempat
// yang aneh ("mengam-puni"); kata dibiarkan utuh.
Font.registerHyphenationCallback((word) => [word]);

const hasArabic = (text: string) => /[\u0600-\u06FF]/.test(text);

let arabicFontCache: fontkit.Font | null = null;
function arabicFont() {
  arabicFontCache ??= fontkit.openSync(path.join(FONT_DIR, "NotoNaskhArabic-Regular.ttf"));
  return arabicFontCache;
}

/**
 * Teks Arab digambar sebagai vektor, bukan <Text>.
 *
 * react-pdf 3.x (textkit) memetakan glyph kembali ke posisi huruf dengan cara
 * yang salah untuk huruf Arab yang sudah dibentuk/digabung (ligatur seperti
 * "لا" dan "الله"): ujung kalimat ikut terpotong — "وبركاته" tercetak "وبرك".
 * fontkit (mesin font yang juga dipakai react-pdf) membentuk teksnya dengan
 * benar, jadi hasil bentukannya langsung digambar sebagai path.
 */
function ArabicText({ text, fontSize, color }: { text: string; fontSize: number; color: string }) {
  const font = arabicFont();
  // Arah "rtl": fontkit mengembalikan glyph dalam urutan tampil (kanan → kiri).
  const run = font.layout(text, undefined, undefined, undefined, "rtl");
  const k = fontSize / font.unitsPerEm;
  const ascent = font.ascent * k;
  const height = (font.ascent - font.descent) * k;
  let x = 0;
  const parts: string[] = [];
  run.glyphs.forEach((glyph, i) => {
    const pos = run.positions[i];
    const d = glyph.path
      .scale(k, -k)
      .translate(x + pos.xOffset * k, ascent - pos.yOffset * k)
      .toSVG();
    if (d) parts.push(d);
    x += pos.xAdvance * k;
  });
  const width = Math.max(1, Math.ceil(x));
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Path d={parts.join(" ")} fill={color} />
    </Svg>
  );
}

/**
 * Struktur laporan mengikuti template "Laporan Bulanan Organisasi Santri
 * Babussalam":
 *   Sampul → Daftar Isi → Bab 1 Pendahuluan → Bab 2 Laporan per Divisi
 *   → Laporan OSBA (Umum) → Laporan Keuangan → Bab 3 Penutup
 *
 * Teks prakata/penutup/tanda tangan dan kriteria penilaian tiap divisi
 * diambil dari database (diedit di halaman Pengaturan), bukan di-hardcode.
 */

const BRAND = "#0d8a5f";
const NAVY = "#0f2a4a";
const AMBER = "#b45309";
const RED = "#b91c1c";
const SLATE = "#475569";
const SLATE_LIGHT = "#64748b";
const BORDER = "#e2e8f0";
const ZEBRA = "#f8fafc";
const TINT = "#f0fdf4";

const styles = StyleSheet.create({
  page: { paddingTop: 72, paddingBottom: 58, paddingHorizontal: 44, fontSize: 9.5, fontFamily: SANS, color: "#1e293b" },

  runningHeader: {
    position: "absolute", top: 0, left: 0, right: 0, height: 48, paddingHorizontal: 44,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    borderBottomWidth: 2, borderBottomColor: NAVY,
  },
  hdBrand: { fontSize: 10.5, fontWeight: "bold", color: NAVY },
  hdSub: { fontSize: 7.5, color: SLATE_LIGHT, marginTop: 1 },
  hdPeriod: { fontSize: 8, color: SLATE, backgroundColor: TINT, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 3 },

  footer: {
    position: "absolute", bottom: 0, left: 0, right: 0, height: 36, paddingHorizontal: 44,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    borderTopWidth: 0.5, borderTopColor: BORDER,
  },
  footerText: { fontSize: 7, color: "#94a3b8" },

  // Sampul
  coverBar: { height: 10, backgroundColor: NAVY },
  coverBody: { flex: 1, paddingHorizontal: 56, paddingTop: 110, alignItems: "center" },
  coverEyebrow: { fontSize: 10, letterSpacing: 4, color: SLATE_LIGHT },
  coverOrg: { fontSize: 14, color: SLATE, marginTop: 12, textAlign: "center" },
  coverTitle: { fontSize: 30, fontWeight: "bold", color: NAVY, marginTop: 20, textAlign: "center" },
  coverRule: { width: 70, height: 3, backgroundColor: BRAND, marginTop: 20, marginBottom: 20, borderRadius: 2 },
  coverPeriodBox: { borderWidth: 1.5, borderColor: NAVY, borderRadius: 5, paddingVertical: 11, paddingHorizontal: 30 },
  coverPeriodLabel: { fontSize: 7.5, color: SLATE_LIGHT, textAlign: "center", letterSpacing: 1.5 },
  coverPeriodValue: { fontSize: 17, color: NAVY, fontWeight: "bold", textAlign: "center", marginTop: 4 },
  coverStats: { flexDirection: "row", gap: 12, marginTop: 54 },
  coverStat: { alignItems: "center", width: 92, paddingVertical: 10, borderRadius: 4, backgroundColor: ZEBRA },
  coverStatVal: { fontSize: 18, fontWeight: "bold", color: NAVY },
  coverStatLbl: { fontSize: 7, color: SLATE_LIGHT, marginTop: 3, textAlign: "center" },
  coverFoot: { position: "absolute", bottom: 44, left: 0, right: 0, alignItems: "center" },

  // Bab & judul
  babLabel: { fontSize: 9, letterSpacing: 3, color: BRAND, marginBottom: 4 },
  babTitle: { fontSize: 22, fontWeight: "bold", color: NAVY, marginBottom: 6 },
  babRule: { width: 54, height: 2.5, backgroundColor: BRAND, marginBottom: 18, borderRadius: 2 },
  pageTitle: { fontSize: 16, fontWeight: "bold", color: NAVY },
  pageSub: { fontSize: 8.5, color: SLATE_LIGHT, marginTop: 2, marginBottom: 12 },

  paragraph: { fontSize: 10, lineHeight: 1.6, color: "#334155", marginBottom: 9, textAlign: "justify" },
  salam: { fontSize: 12, color: NAVY, textAlign: "center", marginBottom: 16 },

  section: { marginTop: 16 },
  secTitleRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  secBar: { width: 3, height: 11, backgroundColor: BRAND, marginRight: 6 },
  secTitle: { fontSize: 10.5, fontWeight: "bold", color: NAVY, letterSpacing: 0.4 },

  divHeader: { flexDirection: "row", alignItems: "center", marginBottom: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 4 },
  divBadge: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", marginRight: 9 },
  divBadgeTxt: { fontSize: 11, fontWeight: "bold", color: "#fff" },
  divName: { fontSize: 13, fontWeight: "bold", color: "#fff" },
  subheading: { fontSize: 9, fontWeight: "bold", marginTop: 11, marginBottom: 5, color: NAVY },

  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: BORDER, paddingVertical: 4.5, paddingHorizontal: 4 },
  rowZebra: { backgroundColor: ZEBRA },
  headerRow: { flexDirection: "row", backgroundColor: NAVY, paddingVertical: 5.5, paddingHorizontal: 4, borderRadius: 2 },
  // Jarak antar-kolom: Noto Sans lebih lebar dari Helvetica, tanpa ini isi
  // kolom yang bersebelahan saling menempel ("60%Aktif").
  cell: { flex: 1, fontSize: 8.5, paddingHorizontal: 3 },
  cellRight: { flex: 1, fontSize: 8.5, textAlign: "right", paddingHorizontal: 3 },
  cellBold: { flex: 1, fontSize: 8, fontWeight: "bold", color: "#fff", paddingHorizontal: 3 },
  empty: { paddingVertical: 9, fontSize: 8.5, color: SLATE_LIGHT },

  cardRow: { flexDirection: "row", gap: 9, marginBottom: 4 },
  card: { flex: 1, padding: 9, backgroundColor: "#fff", borderWidth: 0.75, borderColor: BORDER, borderLeftWidth: 3, borderRadius: 3 },
  cardLbl: { fontSize: 7.5, color: SLATE_LIGHT },
  cardVal: { fontSize: 14, fontWeight: "bold", marginTop: 3, color: NAVY },

  divBlock: { marginBottom: 15 },
  badgeRow: { flexDirection: "row", gap: 7, marginBottom: 3, flexWrap: "wrap" },
  badge: { fontSize: 7.5, paddingVertical: 3, paddingHorizontal: 7, borderRadius: 9, backgroundColor: TINT, color: BRAND },
  badgeMuted: { fontSize: 7.5, paddingVertical: 3, paddingHorizontal: 7, borderRadius: 9, backgroundColor: "#f1f5f9", color: SLATE },
  criteriaBox: { backgroundColor: ZEBRA, borderLeftWidth: 2.5, borderLeftColor: BRAND, padding: 8, borderRadius: 3, marginTop: 3 },
  criteriaTxt: { fontSize: 8.5, lineHeight: 1.5, color: "#334155" },

  chartRowLbl: { fontSize: 7.5, color: SLATE },
  chartRowVal: { fontSize: 7.5, fontWeight: "bold", color: NAVY },

  tocRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5, borderBottomWidth: 0.5, borderBottomColor: BORDER },
  tocLabel: { fontSize: 9.5, color: "#334155" },
  tocSub: { fontSize: 9, color: SLATE_LIGHT, paddingLeft: 14 },

  ttdRow: { flexDirection: "row", justifyContent: "space-around", marginTop: 54 },
  ttdBox: { alignItems: "center", width: 180 },
  ttdLine: { borderBottomWidth: 0.75, borderBottomColor: SLATE, width: 150, marginBottom: 5, height: 46 },
  ttdName: { fontSize: 9, fontWeight: "bold", color: NAVY },
  ttdRole: { fontSize: 9, color: SLATE, marginBottom: 2 },
  noteBox: {
    borderWidth: 0.75,
    borderColor: "#cbd5e1",
    borderStyle: "dashed",
    borderRadius: 3,
    height: 72,
  },
});

function formatRp(n: number) {
  return `Rp ${n.toLocaleString("id-ID")}`;
}

const statusLabels: Record<string, string> = {
  planned: "Direncanakan",
  in_progress: "Berjalan",
  done: "Selesai",
  cancelled: "Dibatalkan",
};

const roleLabels: Record<string, string> = {
  ketua: "Ketua",
  wakil: "Wakil",
  sekretaris: "Sekretaris",
  bendahara: "Bendahara",
  anggota: "Anggota",
};

function periodLabel(d: ReportData) {
  return `${MONTH_NAMES[d.period.month - 1] ?? d.period.month} ${d.period.year}`;
}

/**
 * Arsip lama (dibuat versi aplikasi sebelumnya) bisa punya bentuk data berbeda.
 * Normalisasi ini menjamin tiap field yang di-`.map()` selalu array dan tiap
 * teks selalu string, supaya render PDF tidak crash pada arsip lawas.
 */
function normalize(d: Partial<ReportData>): ReportData {
  return {
    period: d.period ?? { month: 1, year: new Date().getFullYear() },
    summary: {
      santriCount: d.summary?.santriCount ?? 0,
      memberCount: d.summary?.memberCount ?? 0,
      divisionCount: d.summary?.divisionCount ?? 0,
      programCount: d.summary?.programCount ?? 0,
      inventoryCount: d.summary?.inventoryCount ?? 0,
      violationTotal: d.summary?.violationTotal ?? 0,
    },
    finance: {
      totalIncome: d.finance?.totalIncome ?? 0,
      totalExpense: d.finance?.totalExpense ?? 0,
      balance: d.finance?.balance ?? 0,
      byCategory: d.finance?.byCategory ?? [],
      ledger: d.finance?.ledger ?? [],
    },
    violations: {
      byDivision: d.violations?.byDivision ?? [],
      byClass: d.violations?.byClass ?? [],
      matrix: d.violations?.matrix ?? [],
      exceed: d.violations?.exceed ?? [],
    },
    memberViolations: {
      byMember: d.memberViolations?.byMember ?? [],
      total: d.memberViolations?.total ?? 0,
      monthlyTrend: d.memberViolations?.monthlyTrend ?? [],
    },
    programs: {
      planned: d.programs?.planned ?? 0,
      in_progress: d.programs?.in_progress ?? 0,
      done: d.programs?.done ?? 0,
      cancelled: d.programs?.cancelled ?? 0,
      byDivision: d.programs?.byDivision ?? [],
    },
    divisions: (d.divisions ?? []).map((x) => ({
      name: x?.name ?? "-",
      color: x?.color ?? NAVY,
      criteria: x?.criteria ?? null,
      members: x?.members ?? [],
      programs: x?.programs ?? [],
      violationCount: x?.violationCount ?? 0,
      ruleWeeks: x?.ruleWeeks ?? null,
      monthlyTrend: x?.monthlyTrend ?? [],
      avgPerformance: x?.avgPerformance ?? null,
      classViolations: x?.classViolations ?? [],
      frequentMembers: x?.frequentMembers ?? [],
    })),
    texts: {
      salam: d.texts?.salam ?? "",
      prakata: d.texts?.prakata ?? "",
      penutup: d.texts?.penutup ?? "",
      ttd3: d.texts?.ttd3 ?? "Sekretaris I",
      ttd4: d.texts?.ttd4 ?? "Sekretaris II",
      catatanOsba: d.texts?.catatanOsba ?? "",
      catatanPembina: d.texts?.catatanPembina ?? "",
      ttd1: d.texts?.ttd1 ?? "Ketua OSBA",
      ttd2: d.texts?.ttd2 ?? "Wakil Ketua OSBA",
    },
  };
}

// ------------------------------------------------------------- Komponen kecil

function RunningHeader({ section, data }: { section: string; data: ReportData }) {
  return (
    <View style={styles.runningHeader} fixed>
      <View>
        <Text style={styles.hdBrand}>OSBA · {section}</Text>
        <Text style={styles.hdSub}>Organisasi Santri Babussalam</Text>
      </View>
      <Text style={styles.hdPeriod}>{periodLabel(data)}</Text>
    </View>
  );
}

function Footer() {
  return (
    <View style={styles.footer} fixed>
      <Text style={styles.footerText}>
        Digenerate otomatis {new Date().toLocaleDateString("id-ID")} · OSBABASE
      </Text>
      <Text
        style={styles.footerText}
        render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} / ${totalPages}`}
      />
    </View>
  );
}

function SecTitle({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.secTitleRow} minPresenceAhead={40}>
      <View style={styles.secBar} />
      <Text style={styles.secTitle}>{children}</Text>
    </View>
  );
}

function TableHead({ columns }: { columns: { label: string; flex?: number; right?: boolean }[] }) {
  return (
    <View style={styles.headerRow} wrap={false} minPresenceAhead={20}>
      {columns.map((c, i) => (
        <Text key={i} style={[styles.cellBold, { flex: c.flex ?? 1 }, c.right ? { textAlign: "right" } : {}]}>
          {c.label}
        </Text>
      ))}
    </View>
  );
}

function Empty({ text }: { text: string }) {
  return <Text style={styles.empty}>{text}</Text>;
}

function StatCard({ label, value, accent = BRAND }: { label: string; value: string | number; accent?: string }) {
  return (
    <View style={[styles.card, { borderLeftColor: accent }]}>
      <Text style={styles.cardLbl}>{label}</Text>
      <Text style={styles.cardVal}>{value}</Text>
    </View>
  );
}

function BarChart({
  data,
  color = BRAND,
  trackWidth = 290,
  barHeight = 10,
  labelWidth = 130,
  valueWidth = 42,
  format = (n: number) => String(n),
}: {
  data: { label: string; value: number }[];
  color?: string;
  trackWidth?: number;
  barHeight?: number;
  labelWidth?: number;
  valueWidth?: number;
  format?: (n: number) => string;
}) {
  if (data.length === 0) return <Empty text="Tidak ada data" />;
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View>
      {data.map((d, i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center", marginBottom: 4.5 }}>
          <Text style={[styles.chartRowLbl, { width: labelWidth }]}>{d.label}</Text>
          <Svg width={trackWidth} height={barHeight}>
            <Rect x={0} y={0} width={trackWidth} height={barHeight} fill="#eef2f7" rx={2} />
            <Rect x={0} y={0} width={Math.max(2, (d.value / max) * trackWidth)} height={barHeight} fill={color} rx={2} />
          </Svg>
          <Text style={[styles.chartRowVal, { width: valueWidth, textAlign: "right" }]}>
            {format(d.value)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Grafik garis tren per bulan — meniru "Mukholafah divisi perbulan"
 * pada template docx. Bulan tanpa data tetap digambar (nilai 0).
 */
function LineChart({
  data,
  color = BRAND,
  width = 470,
  height = 96,
}: {
  data: { month: number; count: number }[];
  color?: string;
  width?: number;
  height?: number;
}) {
  if (data.length === 0) return <Empty text="Tidak ada data" />;

  const padL = 24;
  const padR = 6;
  const padT = 8;
  const padB = 16;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const max = Math.max(1, ...data.map((d) => d.count));
  const stepX = data.length > 1 ? plotW / (data.length - 1) : 0;

  const points = data.map((d, i) => ({
    x: padL + i * stepX,
    y: padT + plotH - (d.count / max) * plotH,
  }));
  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <View wrap={false}>
      <Svg width={width} height={height}>
        {[0, 0.5, 1].map((f, i) => {
          const y = padT + plotH * f;
          return (
            <Line
              key={i}
              x1={padL}
              y1={y}
              x2={padL + plotW}
              y2={y}
              stroke="#e2e8f0"
              strokeWidth={0.5}
            />
          );
        })}
        <Polyline points={polyline} fill="none" stroke={color} strokeWidth={1.4} />
        {points.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={1.8} fill={color} />
        ))}
      </Svg>
      <View style={{ flexDirection: "row", marginLeft: padL, width: plotW, marginTop: -12 }}>
        {data.map((d, i) => (
          <Text
            key={i}
            style={{
              fontSize: 5.5,
              color: SLATE_LIGHT,
              width: plotW / data.length,
              textAlign: "center",
            }}
          >
            {MONTH_SHORT[d.month - 1]}
          </Text>
        ))}
      </View>
      <Text style={{ fontSize: 5.5, color: SLATE_LIGHT, marginTop: 3 }}>
        Tertinggi {max} · total {data.reduce((s, d) => s + d.count, 0)} sepanjang tahun
      </Text>
    </View>
  );
}

function ContentPage({
  section,
  data,
  children,
}: {
  section: string;
  data: ReportData;
  children: React.ReactNode;
}) {
  return (
    <Page size="A4" style={styles.page}>
      <RunningHeader section={section} data={data} />
      {children}
      <Footer />
    </Page>
  );
}

/** Satu blok divisi di Bab 2 — sesuai urutan sub-bagian pada template docx. */
function DivisionBlock({ div, data }: { div: ReportData["divisions"][number]; data: ReportData }) {
  const initial = div.name.replace(/^Divisi\s+/i, "").charAt(0).toUpperCase();
  return (
    // Blok divisi BOLEH terbelah ke halaman berikutnya. Sebelumnya `wrap={false}`:
    // divisi yang isinya lebih panjang dari satu halaman terpotong di tepi
    // bawah, dan halaman kosong muncul sebelum setiap divisi.
    <View style={styles.divBlock}>
      <View style={[styles.divHeader, { backgroundColor: div.color }]} wrap={false}>
        <View style={[styles.divBadge, { backgroundColor: "rgba(255,255,255,0.25)" }]}>
          <Text style={styles.divBadgeTxt}>{initial}</Text>
        </View>
        <Text style={styles.divName}>{div.name.toUpperCase()}</Text>
      </View>

      <View style={styles.badgeRow}>
        <Text style={div.avgPerformance !== null ? styles.badge : styles.badgeMuted}>
          {div.avgPerformance !== null
            ? `Kinerja rata-rata ${div.avgPerformance}%`
            : "Kinerja belum dinilai"}
        </Text>
        <Text style={styles.badgeMuted}>{div.members.length} anggota</Text>
        <Text style={styles.badgeMuted}>
          {div.programs.filter((p) => p.status === "done").length}/{div.programs.length} program selesai
        </Text>
        <Text style={styles.badgeMuted}>{div.violationCount} pelanggaran dicatat</Text>
        {div.ruleWeeks !== null && (
          <Text style={styles.badgeMuted}>Aturan berjalan {div.ruleWeeks} minggu</Text>
        )}
      </View>

      {/* 1. Gambaran umum program kerja */}
      <Text style={styles.subheading} minPresenceAhead={40}>Gambaran Umum Program Kerja</Text>
      {div.programs.length === 0 ? (
        <Empty text="Tidak ada program kerja pada periode ini" />
      ) : (
        <>
          <TableHead
            columns={[
              { label: "Program", flex: 1.9 },
              { label: "Target", flex: 1.3 },
              { label: "PIC" },
              { label: "Status" },
              { label: "Progress", right: true },
            ]}
          />
          {div.programs.map((p, j) => (
            <View key={j} style={[styles.row, j % 2 === 1 ? styles.rowZebra : {}]} wrap={false}>
              <Text style={[styles.cell, { flex: 1.9 }]}>{p.title}</Text>
              <Text style={[styles.cell, { flex: 1.3 }]}>{p.target ?? "-"}</Text>
              <Text style={styles.cell}>{p.pic ?? "-"}</Text>
              <Text style={styles.cell}>{statusLabels[p.status] ?? p.status}</Text>
              <Text style={styles.cellRight}>{p.progress}%</Text>
            </View>
          ))}
        </>
      )}

      {/* 2. Kriteria penilaian anggota */}
      <Text style={styles.subheading} minPresenceAhead={40}>Kriteria Penilaian Anggota</Text>
      {div.criteria && div.criteria.trim() !== "" ? (
        <View style={styles.criteriaBox}>
          <Text style={styles.criteriaTxt}>{div.criteria}</Text>
        </View>
      ) : (
        <Empty text="Kriteria belum diisi (dapat diatur di halaman Pengaturan)" />
      )}

      {/* 3. Kinerja anggota */}
      <Text style={styles.subheading} minPresenceAhead={40}>Kinerja Anggota</Text>
      {div.members.length === 0 ? (
        <Empty text="Belum ada anggota pada periode ini" />
      ) : (
        <>
          <TableHead
            columns={[
              { label: "Nama", flex: 1.7 },
              { label: "Jabatan" },
              { label: "Kinerja", right: true },
              { label: "Catatan", flex: 1.7 },
            ]}
          />
          {div.members.map((m, j) => (
            <View key={j} style={[styles.row, j % 2 === 1 ? styles.rowZebra : {}]} wrap={false}>
              <Text style={[styles.cell, { flex: 1.7 }]}>{m.name}</Text>
              <Text style={styles.cell}>{roleLabels[m.role] ?? m.role}</Text>
              <Text style={styles.cellRight}>
                {m.performance !== null ? `${m.performance}%` : "-"}
              </Text>
              <Text style={[styles.cell, { flex: 1.7 }]}>{m.notes ?? "-"}</Text>
            </View>
          ))}
        </>
      )}

      {/* 4. Laporan pelanggar (kelas yang dicatat divisi ini) */}
      <Text style={styles.subheading} minPresenceAhead={40}>Laporan Pelanggar — Rekap Kelas</Text>
      {div.classViolations.length === 0 ? (
        <Empty text="Tidak ada -" />
      ) : (
        <>
          <TableHead columns={[{ label: "Kelas", flex: 3 }, { label: "Jumlah", right: true }]} />
          {div.classViolations.map((c, j) => (
            <View key={j} style={[styles.row, j % 2 === 1 ? styles.rowZebra : {}]} wrap={false}>
              <Text style={[styles.cell, { flex: 3 }]}>{c.class}</Text>
              <Text style={styles.cellRight}>{c.count}×</Text>
            </View>
          ))}
        </>
      )}

      {/* 4b. Tren per bulan — "Mukholafah divisi perbulan" pada template */}
      {div.monthlyTrend.some((t) => t.count > 0) && (
        <>
          <Text style={styles.subheading} minPresenceAhead={40}>Mukholafah Divisi per Bulan</Text>
          <LineChart data={div.monthlyTrend} color={div.color} />
        </>
      )}

      {/* 5. Anggota divisi yang melanggar */}
      <Text style={styles.subheading} minPresenceAhead={40}>Anggota Divisi yang Melanggar</Text>
      {div.frequentMembers.length === 0 ? (
        <Empty text="Tidak ada -" />
      ) : (
        <>
          <TableHead columns={[{ label: "Nama", flex: 3 }, { label: "Jumlah", right: true }]} />
          {div.frequentMembers.map((m, j) => (
            <View key={j} style={[styles.row, j % 2 === 1 ? styles.rowZebra : {}]} wrap={false}>
              <Text style={[styles.cell, { flex: 3 }]}>{m.name}</Text>
              <Text style={styles.cellRight}>{m.count}×</Text>
            </View>
          ))}
        </>
      )}
    </View>
  );
}

// ------------------------------------------------------------------ Dokumen

export function ReportDocument({ data: raw }: { data: ReportData }) {
  const data = normalize(raw ?? {});

  const violasiDivisi = data.violations.byDivision.map((d) => ({
    label: d.division.replace(/^Divisi\s+/i, ""),
    value: d.count,
  }));
  const violasiKelas = data.violations.byClass.map((c) => ({ label: c.class, value: c.count }));
  const kinerjaDivisi = data.divisions
    .filter((d) => d.avgPerformance !== null)
    .map((d) => ({ label: d.name.replace(/^Divisi\s+/i, ""), value: d.avgPerformance ?? 0 }));
  const kelasTerdisiplin = [...violasiKelas].sort((a, b) => a.value - b.value).slice(0, 5);

  return (
    <Document>
      {/* ---------------------------------------------------- SAMPUL */}
      <Page size="A4" style={{ fontFamily: SANS }}>
        <View style={styles.coverBar} />
        <View style={styles.coverBody}>
          <Text style={styles.coverEyebrow}>LAPORAN BULANAN</Text>
          <Text style={styles.coverOrg}>Organisasi Santri Babussalam (OSBA)</Text>
          <Text style={styles.coverTitle}>Laporan Kinerja{"\n"}& Keuangan Organisasi</Text>
          <View style={styles.coverRule} />
          <View style={styles.coverPeriodBox}>
            <Text style={styles.coverPeriodLabel}>PERIODE PELAPORAN</Text>
            <Text style={styles.coverPeriodValue}>{periodLabel(data)}</Text>
          </View>

          <View style={styles.coverStats}>
            {[
              { v: data.summary.santriCount, l: "Santri" },
              { v: data.summary.memberCount, l: "Anggota OSBA" },
              { v: data.summary.divisionCount, l: "Divisi" },
              { v: data.summary.programCount, l: "Program" },
              { v: data.summary.violationTotal, l: "Pelanggaran" },
            ].map((s, i) => (
              <View key={i} style={styles.coverStat}>
                <Text style={styles.coverStatVal}>{s.v}</Text>
                <Text style={styles.coverStatLbl}>{s.l}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={styles.coverFoot}>
          <Text style={{ fontSize: 8, color: SLATE_LIGHT }}>OSBABASE</Text>
          <Text style={{ fontSize: 7.5, color: "#94a3b8", marginTop: 2 }}>
            Dokumen digenerate otomatis pada {new Date().toLocaleDateString("id-ID")}
          </Text>
        </View>
        <View style={[styles.coverBar, { position: "absolute", bottom: 0, left: 0, right: 0 }]} />
      </Page>

      {/* ----------------------------------------- DAFTAR ISI + BAB 1 */}
      <ContentPage section="Pendahuluan" data={data}>
        <Text style={styles.pageTitle}>Daftar Isi</Text>
        <View style={{ marginTop: 10, marginBottom: 24 }}>
          <View style={styles.tocRow}>
            <Text style={styles.tocLabel}>Bab 1 — Pendahuluan</Text>
          </View>
          <View style={styles.tocRow}>
            <Text style={styles.tocLabel}>Bab 2 — Laporan Bulanan per Divisi</Text>
          </View>
          {data.divisions.map((d, i) => (
            <View key={i} style={styles.tocRow}>
              <Text style={styles.tocSub}>{d.name}</Text>
            </View>
          ))}
          <View style={styles.tocRow}>
            <Text style={styles.tocLabel}>Laporan OSBA (Umum)</Text>
          </View>
          <View style={styles.tocRow}>
            <Text style={styles.tocLabel}>Laporan Keuangan</Text>
          </View>
          <View style={styles.tocRow}>
            <Text style={styles.tocLabel}>Bab 3 — Penutup</Text>
          </View>
        </View>

        <Text style={styles.babLabel}>BAB 1</Text>
        <Text style={styles.babTitle}>Pendahuluan</Text>
        <View style={styles.babRule} />

        {data.texts.salam.trim() !== "" && (
          hasArabic(data.texts.salam) ? (
            <View style={{ alignItems: "center", marginBottom: styles.salam.marginBottom }}>
              <ArabicText text={data.texts.salam.trim()} fontSize={15} color={NAVY} />
            </View>
          ) : (
            <Text style={styles.salam}>{data.texts.salam}</Text>
          )
        )}
        {data.texts.prakata
          .split(/\n\s*\n/)
          .filter((p) => p.trim() !== "")
          .map((p, i) => (
            <Text key={i} style={styles.paragraph}>
              {p.trim()}
            </Text>
          ))}
      </ContentPage>

      {/* --------------------------------- BAB 2: LAPORAN PER DIVISI */}
      <ContentPage section="Laporan per Divisi" data={data}>
        <Text style={styles.babLabel}>BAB 2</Text>
        <Text style={styles.babTitle}>Laporan Bulanan</Text>
        <View style={styles.babRule} />

        <View style={styles.cardRow}>
          <StatCard label="Direncanakan" value={data.programs.planned} accent={SLATE} />
          <StatCard label="Berjalan" value={data.programs.in_progress} accent={AMBER} />
          <StatCard label="Selesai" value={data.programs.done} accent={BRAND} />
          <StatCard label="Dibatalkan" value={data.programs.cancelled} accent={RED} />
        </View>

        <View style={styles.section}>
          <SecTitle>STATUS PROGRAM KERJA TIAP DIVISI</SecTitle>
          <TableHead
            columns={[
              { label: "Divisi", flex: 1.7 },
              { label: "Rencana", right: true },
              { label: "Berjalan", right: true },
              { label: "Selesai", right: true },
              { label: "Batal", right: true },
            ]}
          />
          {data.programs.byDivision.length === 0 ? (
            <Empty text="Tidak ada program kerja" />
          ) : (
            data.programs.byDivision.map((d, i) => (
              <View key={i} style={[styles.row, i % 2 === 1 ? styles.rowZebra : {}]} wrap={false}>
                <Text style={[styles.cell, { flex: 1.7 }]}>{d.division}</Text>
                <Text style={styles.cellRight}>{d.planned}</Text>
                <Text style={styles.cellRight}>{d.in_progress}</Text>
                <Text style={styles.cellRight}>{d.done}</Text>
                <Text style={styles.cellRight}>{d.cancelled}</Text>
              </View>
            ))
          )}
        </View>

        {data.divisions.length === 0 ? (
          <Empty text="Tidak ada data divisi" />
        ) : (
          data.divisions.map((div, i) => (
            <View key={i} style={i === 0 ? { marginTop: 18 } : {}} break={i > 0}>
              <DivisionBlock div={div} data={data} />
            </View>
          ))
        )}
      </ContentPage>

      {/* --------------------------------------- LAPORAN OSBA (UMUM) */}
      <ContentPage section="Laporan OSBA (Umum)" data={data}>
        <Text style={styles.pageTitle}>Laporan OSBA (Umum)</Text>
        <Text style={styles.pageSub}>
          Rekap lintas divisi — statistik pelanggaran, kelas, dan kinerja
        </Text>

        <View style={styles.section}>
          <SecTitle>PELANGGARAN SANTRI PER DIVISI</SecTitle>
          <BarChart data={violasiDivisi} color={RED} />
        </View>

        <View style={styles.section}>
          <SecTitle>PELANGGARAN SANTRI PER KELAS</SecTitle>
          <BarChart data={violasiKelas} color={AMBER} labelWidth={56} />
        </View>

        {kelasTerdisiplin.length > 0 && (
          <View style={styles.section}>
            <SecTitle>KELAS PALING DISIPLIN (PELANGGARAN TERSEDIKIT)</SecTitle>
            <BarChart data={kelasTerdisiplin} color={BRAND} labelWidth={56} />
          </View>
        )}

        <View style={styles.section} break>
          <SecTitle>MATRIKS PELANGGARAN KELAS × DIVISI</SecTitle>
          <TableHead
            columns={[
              { label: "Kelas" },
              { label: "Divisi Pencatat", flex: 2 },
              { label: "Jumlah", right: true },
            ]}
          />
          {data.violations.matrix.length === 0 ? (
            <Empty text="Tidak ada data pada periode ini" />
          ) : (
            data.violations.matrix.map((m, i) => (
              <View key={i} style={[styles.row, i % 2 === 1 ? styles.rowZebra : {}]} wrap={false}>
                <Text style={styles.cell}>{m.class}</Text>
                <Text style={[styles.cell, { flex: 2 }]}>{m.division}</Text>
                <Text style={styles.cellRight}>{m.count}</Text>
              </View>
            ))
          )}
        </View>

        {kinerjaDivisi.length > 0 && (
          <View style={styles.section}>
            <SecTitle>RATA-RATA KINERJA ANGGOTA PER DIVISI</SecTitle>
            <BarChart data={kinerjaDivisi} color={BRAND} format={(n) => `${n}%`} />
          </View>
        )}

        {data.memberViolations.monthlyTrend.some((t) => t.count > 0) && (
          <View style={styles.section}>
            <SecTitle>JUMLAH PELANGGARAN OSBA PER BULAN</SecTitle>
            <LineChart data={data.memberViolations.monthlyTrend} color={RED} />
          </View>
        )}

        <View style={styles.section}>
          <SecTitle>PELANGGARAN ANGGOTA OSBA</SecTitle>
          <TableHead
            columns={[
              { label: "Nama", flex: 1.8 },
              { label: "Divisi", flex: 1.3 },
              { label: "Jumlah", right: true },
            ]}
          />
          {data.memberViolations.byMember.length === 0 ? (
            <Empty text="Tidak ada pelanggaran anggota OSBA" />
          ) : (
            data.memberViolations.byMember.map((m, i) => (
              <View key={i} style={[styles.row, i % 2 === 1 ? styles.rowZebra : {}]} wrap={false}>
                <Text style={[styles.cell, { flex: 1.8 }]}>{m.name}</Text>
                <Text style={[styles.cell, { flex: 1.3 }]}>{m.division}</Text>
                <Text style={styles.cellRight}>{m.count}×</Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.section}>
          <SecTitle>SANTRI MELEBIHI BATAS PELANGGARAN</SecTitle>
          <TableHead
            columns={[
              { label: "Nama", flex: 1.7 },
              { label: "Kelas" },
              { label: "Divisi", flex: 1.2 },
              { label: "Jumlah", right: true },
              { label: "Catatan", flex: 1.5 },
            ]}
          />
          {data.violations.exceed.length === 0 ? (
            <Empty text="Tidak ada" />
          ) : (
            data.violations.exceed.map((e, i) => (
              <View key={i} style={[styles.row, i % 2 === 1 ? styles.rowZebra : {}]} wrap={false}>
                <Text style={[styles.cell, { flex: 1.7 }]}>{e.name}</Text>
                <Text style={styles.cell}>{e.class}</Text>
                <Text style={[styles.cell, { flex: 1.2 }]}>{e.division}</Text>
                <Text style={styles.cellRight}>{e.count}×</Text>
                <Text style={[styles.cell, { flex: 1.5 }]}>{e.notes ?? "-"}</Text>
              </View>
            ))
          )}
        </View>
      </ContentPage>

      {/* -------------------------------------------- LAPORAN KEUANGAN */}
      <ContentPage section="Laporan Keuangan" data={data}>
        <Text style={styles.pageTitle}>Laporan Keuangan</Text>
        <Text style={styles.pageSub}>Buku kas {periodLabel(data)} dengan saldo berjalan</Text>

        <View style={styles.cardRow}>
          <StatCard label="Pemasukan" value={formatRp(data.finance.totalIncome)} accent={BRAND} />
          <StatCard label="Pengeluaran" value={formatRp(data.finance.totalExpense)} accent={RED} />
          <StatCard
            label="Saldo"
            value={formatRp(data.finance.balance)}
            accent={data.finance.balance >= 0 ? BRAND : RED}
          />
        </View>

        <View style={styles.section}>
          <SecTitle>BUKU KAS</SecTitle>
          <TableHead
            columns={[
              { label: "No", flex: 0.35 },
              { label: "Tanggal" },
              { label: "Keterangan", flex: 2 },
              { label: "Debit", right: true },
              { label: "Kredit", right: true },
              { label: "Saldo", right: true },
            ]}
          />
          {data.finance.ledger.length === 0 ? (
            <Empty text="Tidak ada transaksi pada periode ini" />
          ) : (
            data.finance.ledger.map((l, i) => (
              <View key={i} style={[styles.row, i % 2 === 1 ? styles.rowZebra : {}]} wrap={false}>
                <Text style={[styles.cell, { flex: 0.35 }]}>{i + 1}</Text>
                <Text style={styles.cell}>{l.date}</Text>
                <Text style={[styles.cell, { flex: 2 }]}>{l.description}</Text>
                <Text style={styles.cellRight}>{l.debit > 0 ? formatRp(l.debit) : "-"}</Text>
                <Text style={styles.cellRight}>{l.credit > 0 ? formatRp(l.credit) : "-"}</Text>
                <Text style={styles.cellRight}>{formatRp(l.balance)}</Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.section}>
          <SecTitle>REKAP PER KATEGORI</SecTitle>
          <TableHead
            columns={[{ label: "Tipe" }, { label: "Kategori", flex: 2 }, { label: "Jumlah", right: true }]}
          />
          {data.finance.byCategory.length === 0 ? (
            <Empty text="Tidak ada data" />
          ) : (
            data.finance.byCategory.map((c, i) => (
              <View key={i} style={[styles.row, i % 2 === 1 ? styles.rowZebra : {}]} wrap={false}>
                <Text style={styles.cell}>{c.type === "income" ? "Pemasukan" : "Pengeluaran"}</Text>
                <Text style={[styles.cell, { flex: 2 }]}>{c.category}</Text>
                <Text style={styles.cellRight}>{formatRp(c.amount)}</Text>
              </View>
            ))
          )}
        </View>
      </ContentPage>

      {/* -------------------------------------------- BAB 3: PENUTUP */}
      <ContentPage section="Penutup" data={data}>
        <Text style={styles.babLabel}>BAB 3</Text>
        <Text style={styles.babTitle}>Penutup</Text>
        <View style={styles.babRule} />

        {data.texts.penutup
          .split(/\n\s*\n/)
          .filter((p) => p.trim() !== "")
          .map((p, i) => (
            <Text key={i} style={styles.paragraph}>
              {p.trim()}
            </Text>
          ))}

        <Text style={[styles.paragraph, { marginTop: 18, textAlign: "right" }]}>
          {new Date().toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </Text>
        <Text style={[styles.paragraph, { textAlign: "center", marginTop: 6 }]}>Mengetahui,</Text>

        {/* Empat tanda tangan sesuai template docx */}
        <View style={styles.ttdRow}>
          <View style={styles.ttdBox}>
            <Text style={styles.ttdRole}>{data.texts.ttd1}</Text>
            <View style={styles.ttdLine} />
          </View>
          <View style={styles.ttdBox}>
            <Text style={styles.ttdRole}>{data.texts.ttd2}</Text>
            <View style={styles.ttdLine} />
          </View>
        </View>
        <View style={[styles.ttdRow, { marginTop: 24 }]}>
          <View style={styles.ttdBox}>
            <Text style={styles.ttdRole}>{data.texts.ttd3}</Text>
            <View style={styles.ttdLine} />
          </View>
          <View style={styles.ttdBox}>
            <Text style={styles.ttdRole}>{data.texts.ttd4}</Text>
            <View style={styles.ttdLine} />
          </View>
        </View>

        {/* Catatan — ruang isian sesuai template docx */}
        <View style={styles.section}>
          <SecTitle>CATATAN DARI OSBA</SecTitle>
          {data.texts.catatanOsba.trim() !== "" ? (
            <Text style={styles.paragraph}>{data.texts.catatanOsba}</Text>
          ) : (
            <View style={styles.noteBox} />
          )}
        </View>

        <View style={styles.section}>
          <SecTitle>CATATAN DAN SARAN DARI PEMBINA OSBA</SecTitle>
          {data.texts.catatanPembina.trim() !== "" ? (
            <Text style={styles.paragraph}>{data.texts.catatanPembina}</Text>
          ) : (
            <View style={styles.noteBox} />
          )}
        </View>
      </ContentPage>
    </Document>
  );
}
