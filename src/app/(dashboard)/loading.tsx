/**
 * Skeleton yang muncul SEKETIKA saat pindah halaman.
 *
 * Halaman-halaman di sini adalah Server Component yang menunggu query
 * Supabase, jadi tanpa file ini browser diam di halaman lama sampai data
 * siap — terasa lambat walau sebenarnya sedang bekerja. Dengan loading.tsx,
 * Next.js langsung menampilkan kerangka ini lalu menukarnya dengan konten
 * asli begitu data tiba.
 */
function Bar({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-muted ${className}`} />;
}

export default function Loading() {
  return (
    <div className="space-y-6">
      {/* Judul + pemilih periode */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Bar className="h-7 w-52" />
          <Bar className="h-4 w-32" />
        </div>
        <Bar className="h-10 w-40" />
      </div>

      {/* Kartu ringkasan */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-[1.25rem] border border-border bg-card p-4 space-y-2"
          >
            <Bar className="h-3 w-20" />
            <Bar className="h-7 w-14" />
          </div>
        ))}
      </div>

      {/* Blok konten utama */}
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="rounded-[1.25rem] border border-border bg-card p-4 space-y-3"
          >
            <Bar className="h-4 w-40" />
            <Bar className="h-[200px] w-full" />
          </div>
        ))}
      </div>

      <div className="rounded-[1.25rem] border border-border bg-card p-4 space-y-3">
        <Bar className="h-4 w-36" />
        {Array.from({ length: 5 }).map((_, i) => (
          <Bar key={i} className="h-9 w-full" />
        ))}
      </div>
    </div>
  );
}
