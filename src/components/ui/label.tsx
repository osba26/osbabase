import * as React from "react";
import { cn } from "@/lib/utils";

const Label = React.forwardRef<HTMLLabelElement, React.LabelHTMLAttributes<HTMLLabelElement>>(
  ({ className, ...props }, ref) => (
    <label
      ref={ref}
      // leading-snug: label panjang yang terlipat tetap terbaca, tidak bertumpuk
      className={cn("text-sm font-medium leading-snug text-foreground", className)}
      {...props}
    />
  )
);
Label.displayName = "Label";

export { Label };
