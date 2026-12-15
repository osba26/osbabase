import * as React from "react";
import { cn } from "@/lib/utils";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, ...props }, ref) => (
    <select
      className={cn(
        // text-ellipsis + min-w-0: pilihan panjang (nama divisi) terpotong
        // rapi dengan "…" di dalam kotak, bukan mendorong kotaknya melebar.
        // py-0: tinggi diatur `h-*` dan teks otomatis di tengah. Dengan py-2,
        // kotak kecil h-8 hanya menyisakan 14px sehingga huruf terpotong bawah.
        "flex h-10 w-full min-w-0 text-ellipsis rounded-xl border border-input bg-card px-3 py-0 text-sm text-foreground transition-colors duration-150 hover:border-primary/40 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = "Select";

export { Select };
