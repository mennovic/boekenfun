import { createClient } from "@/lib/supabase/server";
import { Nav } from "@/components/nav";
import Link from "next/link";
import type { Metadata } from "next";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Categorieën — Boekenfun",
  description: "Bekijk alle categorieën en vind lijstjes over jouw favoriete onderwerp.",
};

export default async function CategorieenPagina() {
  const supabase = await createClient();

  const { data: categorieen } = await supabase
    .from("categorieen")
    .select("id, naam, slug")
    .order("naam");

  const { data: tellingen } = await supabase
    .from("lijstjes")
    .select("categorie_id");

  const aantalPerCategorie = (tellingen ?? []).reduce<Record<number, number>>(
    (acc, l: any) => {
      if (l.categorie_id) acc[l.categorie_id] = (acc[l.categorie_id] ?? 0) + 1;
      return acc;
    },
    {}
  );

  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <div className="max-w-5xl mx-auto w-full px-5 py-12 flex flex-col gap-8">
        <h1 className="text-2xl font-bold">Categorieën</h1>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(categorieen ?? []).map((c) => {
            const aantal = aantalPerCategorie[c.id] ?? 0;
            return (
              <Card key={c.id} className="group hover:shadow-md transition-shadow">
                <Link href={`/categorie/${c.slug}`}>
                  <CardContent className="p-5 flex items-center gap-3">
                    <div className="flex-1">
                      <p className="font-semibold group-hover:text-primary transition-colors">{c.naam}</p>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {aantal === 0
                          ? "Nog geen lijstjes"
                          : `${aantal} lijstje${aantal !== 1 ? "s" : ""}`}
                      </p>
                    </div>
                    <ChevronRight size={16} className="text-muted-foreground group-hover:text-primary transition-colors" />
                  </CardContent>
                </Link>
              </Card>
            );
          })}
        </div>
      </div>
    </main>
  );
}
