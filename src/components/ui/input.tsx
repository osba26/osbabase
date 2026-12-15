import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        // py-0: lihat catatan di select.tsx — padding vertikal memotong teks di kotak h-8.
        "flex h-10 w-full min-w-0 rounded-xl border border-input bg-card px-3.5 py-0 text-sm text-foreground placeholder:text-muted-foreground transition-colors duration-150 hover:border-primary/40 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Input.displayName = "Input";

export { Input };
