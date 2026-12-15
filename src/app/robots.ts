import type { MetadataRoute } from "next";

/** Sistem internal berisi data santri: larang semua mesin pencari. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
