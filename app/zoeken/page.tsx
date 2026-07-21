import { createClient } from "@/lib/supabase/server";
import { Nav } from "@/components/nav";
import { LijstjeKaart } from "@/components/lijstje-kaart";
import type { Metadata } from "next";

type Props = { searchParams: Promise<{ q?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = await searchParams;
  if (!q) return { title: "Zoeken — Boekenfun" };
  return {
    title: `Zoekresultaten voor "${q}" — Boekenfun`,
    description: `Lijstjes gevonden voor: ${q}`,
  };
}

export default async function ZoekenPagina({ searchParams }: Props) {
  const { q } = await searchParams;
  const supabase = await createClient();

  let lijstjes: any[] = [];

  if (q && q.trim().length > 0) {
    const zoekterm = q.trim();

    // Zoek op titel en omschrijving via ilike (hoofdletterongevoelig)
    const { data } = await supabase
      .from("lijstjes")
      .select("id, titel, omschrijving, slug, categorie_slug, afbeelding_url, categorieen(naam), gebruikers(gebruikersnaam)")
      .or(`titel.ilike.%${zoekterm}%,omschrijving.ilike.%${zoekterm}%`)
      .order("aangemaakt_op", { ascending: false })
      .limit(50);

    lijstjes = data ?? [];
  }

  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <div className="max-w-5xl mx-auto w-full px-5 py-12 flex flex-col gap-8">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold">
            {q ? `Resultaten voor "${q}"` : "Zoeken"}
          </h1>
          {q && (
            <p className="text-muted-foreground text-sm">
              {lijstjes.length === 0
                ? "Geen lijstjes gevonden."
                : `${lijstjes.length} lijstje${lijstjes.length !== 1 ? "s" : ""} gevonden`}
            </p>
          )}
        </div>

        {!q && (
          <p className="text-muted-foreground">
            Gebruik de zoekbalk bovenin om lijstjes te vinden.
          </p>
        )}

        {lijstjes.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lijstjes.map((l) => (
              <LijstjeKaart key={l.id} l={l} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
