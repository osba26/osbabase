"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Input nominal rupiah yang memberi pemisah ribuan sambil diketik:
 * mengetik `1500000` tampil sebagai `1.500.000`.
 *
 * Yang dikirim ke server tetap angka mentah lewat <input type="hidden">,
 * bukan teks berformat — kalau "1.500.000" yang terkirim, `z.coerce.number()`
 * di server action akan membacanya sebagai 1.5 (titik dianggap desimal oleh
 * JavaScript), jadi nominal masuk ke database salah tanpa error apa pun.
 *
 * Sengaja `type="text"` + `inputMode="numeric"`: `type="number"` menolak
 * titik pemisah sehingga formatnya tidak bisa ditampilkan, tapi inputMode
 * tetap memunculkan papan angka di ponsel.
 */
export interface CurrencyInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "type"> {
  name: string;
  defaultValue?: number | string;
}

const groupFormatter = new Intl.NumberFormat("id-ID");

/** Buang semua yang bukan angka, lalu rapikan nol di depan ("007" → "7"). */
function toDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return digits;
}

function format(digits: string): string {
  if (digits === "") return "";
  return groupFormatter.format(Number(digits));
}

/** Berapa angka (bukan titik) yang ada sebelum posisi kursor. */
function digitsBefore(text: string, caret: number): number {
  let n = 0;
  for (let i = 0; i < caret && i < text.length; i++) {
    if (text[i] >= "0" && text[i] <= "9") n++;
  }
  return n;
}

/** Posisi kursor yang berisi tepat `n` angka di sebelah kirinya. */
function caretAfterDigits(text: string, n: number): number {
  if (n === 0) return 0;
  let seen = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] >= "0" && text[i] <= "9") {
      seen++;
      if (seen === n) return i + 1;
    }
  }
  return text.length;
}

const CurrencyInput = React.forwardRef<HTMLInputElement, CurrencyInputProps>(
  (
    {
      className,
      name,
      defaultValue,
      onChange,
      // Nol dan nominal berawalan nol ditolak di browser. Server memang sudah
      // menolaknya (`z.coerce.number().positive()`), tapi di sana penolakan
      // itu berupa exception yang jatuh ke halaman error — bukan pesan di
      // sebelah kolomnya.
      pattern = "^[1-9][0-9.]*$",
      title = "Masukkan nominal lebih dari 0",
      ...props
    },
    ref
  ) => {
    const initial = toDigits(String(defaultValue ?? ""));
    const [digits, setDigits] = React.useState(initial);
    const inputRef = React.useRef<HTMLInputElement | null>(null);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const el = e.target;
      const caret = el.selectionStart ?? el.value.length;
      // Jumlah angka di kiri kursor dihitung SEBELUM diformat ulang, lalu
      // kursor dikembalikan ke angka ke-n yang sama. Tanpa ini, mengetik di
      // tengah (mis. memperbaiki "1.00" jadi "1.500") akan melempar kursor
      // ke ujung setiap kali sebuah titik disisipkan.
      const keptDigits = digitsBefore(el.value, caret);
      const next = toDigits(el.value);
      setDigits(next);

      const formatted = format(next);
      requestAnimationFrame(() => {
        const node = inputRef.current;
        if (!node) return;
        const pos = caretAfterDigits(formatted, keptDigits);
        node.setSelectionRange(pos, pos);
      });

      onChange?.(e);
    };

    /**
     * Tolak ketikan yang tidak memuat angka sama sekali (huruf, titik, koma)
     * sebelum masuk ke DOM.
     *
     * Kalau dibiarkan masuk, React mengembalikan nilai controlled-nya SETELAH
     * kita memperbaiki posisi kursor, sehingga kursor terlempar ke ujung —
     * terasa sekali saat pengguna sedang menyunting di tengah angka lalu
     * refleks menekan titik. Ketikan campuran (mis. tempel "1.500.000") tetap
     * diloloskan supaya dibersihkan oleh handleChange.
     */
    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      // Tombol karakter tunggal yang bukan angka dihentikan di sini. Dicegah
      // pada keydown (bukan hanya beforeinput) supaya karakternya tidak pernah
      // sempat masuk DOM: kalau sempat masuk, React mengembalikan nilainya
      // SETELAH kita menaruh kursor, dan kursor ikut bergeser.
      // Pintasan (Ctrl/Cmd+V, Ctrl+A) dan tombol navigasi/hapus tetap lolos:
      // `key`-nya lebih dari satu huruf atau memakai modifier.
      const k = e.key;
      if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !/\d/.test(k)) {
        e.preventDefault();
      }
      props.onKeyDown?.(e);
    };

    const handleBeforeInput = (e: React.FormEvent<HTMLInputElement>) => {
      const data = (e.nativeEvent as InputEvent).data;
      if (typeof data === "string" && data !== "" && !/\d/.test(data)) {
        e.preventDefault();
      }
    };

    return (
      <div className="relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
          Rp
        </span>
        <input
          {...props}
          pattern={pattern}
          title={title}
          ref={(node) => {
            inputRef.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
          }}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={format(digits)}
          onChange={handleChange}
          onBeforeInput={handleBeforeInput}
          onKeyDown={handleKeyDown}
          className={cn(
            // Sama seperti Input biasa, hanya padding kiri dilebihkan untuk "Rp".
            "flex h-10 w-full min-w-0 rounded-xl border border-input bg-card py-0 pl-10 pr-3.5 text-sm text-foreground placeholder:text-muted-foreground transition-colors duration-150 hover:border-primary/40 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
        />
        {/* Inilah yang benar-benar terkirim: angka mentah tanpa titik. */}
        <input type="hidden" name={name} value={digits} />
      </div>
    );
  }
);
CurrencyInput.displayName = "CurrencyInput";

export { CurrencyInput };
