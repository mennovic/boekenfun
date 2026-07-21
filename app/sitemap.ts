import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";

const baseUrl = "https://boekenfun.nl";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { db: { schema: process.env.NEXT_PUBLIC_SUPABASE_SCHEMA || "public" } }
  );

  const [{ data: lijstjes }, { data: categorieen }] = await Promise.all([
    supabase.from("lijstjes").select("slug, categorie_slug, bijgewerkt_op").eq("verborgen", false),
    supabase.from("categorieen").select("slug"),
  ]);

  const lijstjeUrls: MetadataRoute.Sitemap = (lijstjes ?? []).map((l) => ({
    url: `${baseUrl}/${l.categorie_slug ?? "overig"}/${l.slug}`,
    lastModified: l.bijgewerkt_op ? new Date(l.bijgewerkt_op) : undefined,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const categorieUrls: MetadataRoute.Sitemap = (categorieen ?? []).map((c) => ({
    url: `${baseUrl}/categorie/${c.slug}`,
    changeFrequency: "weekly",
    priority: 0.5,
  }));

  const statischeUrls: MetadataRoute.Sitemap = [
    { url: baseUrl, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/lijstjes`, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/categorieen`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${baseUrl}/ranking`, changeFrequency: "daily", priority: 0.5 },
    { url: `${baseUrl}/over-ons`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${baseUrl}/contact`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${baseUrl}/privacy`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${baseUrl}/cookies`, changeFrequency: "yearly", priority: 0.1 },
  ];

  return [...statischeUrls, ...categorieUrls, ...lijstjeUrls];
}
