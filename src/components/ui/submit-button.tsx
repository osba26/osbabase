"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Tombol submit yang otomatis tahu kapan form-nya sedang dikirim.
 *
 * Server Action butuh satu kali bolak-balik ke server, jadi tanpa indikator
 * apa pun tombolnya terasa "diam" sesaat dan pengguna cenderung menekannya
 * dua kali. Di sini tombol langsung berubah jadi spinner + nonaktif, sehingga
 * responsnya terasa seketika dan double-submit ikut tercegah.
 *
 * `confirm`: bila diisi, pengguna harus menyetujui pesan ini dulu. Dipakai
 * semua tombol hapus — sebelumnya satu sentuhan tak sengaja di HP langsung
 * menghapus data tanpa peringatan.
 */
export function SubmitButton({
  children,
  pendingText,
  className,
  disabled,
  confirm,
  onClick,
  ...props
}: ButtonProps & { pendingText?: string; confirm?: string }) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      aria-busy={pending}
      disabled={pending || disabled}
      className={cn(pending && "cursor-progress", className)}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
      {...props}
    >
      {pending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}
