import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/beheer", "/profiel/instellen", "/auth/", "/protected"],
      },
    ],
    sitemap: "https://boekenfun.nl/sitemap.xml",
  };
}
