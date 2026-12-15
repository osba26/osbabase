// fontkit tidak menyertakan definisi TypeScript; hanya bagian yang dipakai
// lib/pdf/report-document.tsx (membentuk teks Arab) yang dideklarasikan.
declare module "fontkit" {
  interface Path {
    scale(sx: number, sy?: number): Path;
    translate(x: number, y: number): Path;
    toSVG(): string;
  }
  interface Glyph {
    path: Path;
  }
  interface GlyphPosition {
    xAdvance: number;
    yAdvance: number;
    xOffset: number;
    yOffset: number;
  }
  interface GlyphRun {
    glyphs: Glyph[];
    positions: GlyphPosition[];
  }
  interface Font {
    unitsPerEm: number;
    ascent: number;
    descent: number;
    layout(
      text: string,
      features?: string[] | Record<string, boolean>,
      script?: string,
      language?: string,
      direction?: "ltr" | "rtl"
    ): GlyphRun;
  }
  export function openSync(filename: string): Font;
}
