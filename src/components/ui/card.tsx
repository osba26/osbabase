import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Kartu bersudut besar ala dashboard modern. `min-w-0` penting: kartu hampir
 * selalu jadi anak grid/flex, dan tanpa itu lebar minimumnya ikut kata
 * terpanjang di dalamnya sehingga isi bisa mendorong keluar kolom.
 */
const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "min-w-0 rounded-[1.25rem] border border-border bg-card text-card-foreground shadow-[0_1px_2px_rgb(16_24_20/0.04)] transition-shadow duration-200 hover:shadow-[0_6px_20px_rgb(16_24_20/0.06)] dark:shadow-none dark:hover:shadow-none",
        className
      )}
      {...props}
    />
  )
);
Card.displayName = "Card";

const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      // Padding sengaja satu nilai (tanpa sm:/lg:). Halaman sering mengirim
      // `p-0`/`p-4`; tailwind-merge tidak menganggap `p-0` menimpa `sm:p-6`,
      // jadi padding responsif di sini akan diam-diam mengalahkan halaman.
      className={cn("flex min-w-0 flex-col space-y-1.5 p-6", className)}
      {...props}
    />
  )
);
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h3
      ref={ref}
      // leading-snug (bukan leading-none): judul yang terlipat ke 2 baris
      // tidak saling menimpa.
      className={cn("break-words text-lg font-semibold leading-snug tracking-tight", className)}
      {...props}
    />
  )
);
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn("text-sm text-muted-foreground", className)} {...props} />
));
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("min-w-0 p-6 pt-0", className)} {...props} />
  )
);
CardContent.displayName = "CardContent";

export { Card, CardHeader, CardTitle, CardDescription, CardContent };
