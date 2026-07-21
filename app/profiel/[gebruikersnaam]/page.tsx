export const dynamic = "force-dynamic";
import { createClient } from "@/lib/supabase/server";
import { Nav } from "@/components/nav";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { LijstjeKaart } from "@/components/lijstje-kaart";
import { ListChecks, ThumbsUp, LayoutList, MessageSquare, Trophy } from "lucide-react";

type Props = { params: Promise<{ gebruikersnaam: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { gebruikersnaam } = await params;
  return { title: `${gebruikersnaam} — Boekenfun` };
}

async function ProfielInhoud({ params }: { params: Promise<{ gebruikersnaam: string }> }) {
  const { gebruikersnaam } = await params;
  const supabase = await createClient();

  const { data: gebruiker } = await supabase
    .from("gebruikers")
    .select("id, gebruikersnaam, aangemaakt_op, punten")
    .eq("gebruikersnaam", gebruikersnaam)
    .single();

  if (!gebruiker) notFound();

  const { data: lijstjes } = await supabase
    .from("lijstjes")
    .select(`
      id, titel, omschrijving, slug, categorie_slug, aangemaakt_op, afbeelding_url,
      categorieen ( naam ),
      gebruikers ( gebruikersnaam )
    `)
    .eq("maker_id", gebruiker.id)
    .eq("verborgen", false)
    .order("aangemaakt_op", { ascending: false });

  const lijstjeIds = lijstjes?.map((l) => l.id) ?? [];

  // Stemmen ophalen op items van deze gebruiker
  let totaalStemmen = 0;
  let totaalItems = 0;
  if (lijstjeIds.length > 0) {
    const { data: itemsData } = await supabase
      .from("items")
      .select("id, stemmen(richting)")
      .in("lijstje_id", lijstjeIds);

    totaalItems = itemsData?.length ?? 0;
    totaalStemmen = itemsData?.reduce((sum, item) => {
      const omhoog = (item.stemmen as any[])?.filter((s) => s.richting === 1).length ?? 0;
      return sum + omhoog;
    }, 0) ?? 0;
  }

  // Reacties van deze gebruiker ophalen
  const { data: reacties } = await supabase
    .from("reacties")
    .select("id, inhoud, aangemaakt_op, item_id, items(naam, lijstjes(categorie_slug, slug))")
    .eq("gebruiker_id", gebruiker.id)
    .eq("verborgen", false)
    .order("aangemaakt_op", { ascending: false })
    .limit(20);

  const lidSinds = new Date(gebruiker.aangemaakt_op).toLocaleDateString("nl-NL", {
    month: "long", year: "numeric",
  });

  return (
    <div className="max-w-3xl mx-auto w-full px-5 py-12 flex flex-col gap-10">

      {/* Header */}
      <div className="flex flex-col gap-2">
        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-2xl font-bold text-primary">
          {gebruikersnaam[0].toUpperCase()}
        </div>
        <h1 className="text-2xl font-bold">{gebruikersnaam}</h1>
        <p className="text-sm text-muted-foreground">Lid sinds {lidSinds}</p>
      </div>

      {/* Statistieken */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="border rounded-xl p-5 flex flex-col gap-1 bg-yellow-50 dark:bg-yellow-950/20 border-yellow-200 dark:border-yellow-900">
          <div className="flex items-center gap-2 text-yellow-700 dark:text-yellow-500">
            <Trophy size={15} />
            <span className="text-xs font-medium uppercase tracking-wide">Punten</span>
          </div>
          <p className="text-3xl font-bold text-yellow-700 dark:text-yellow-500">{gebruiker.punten}</p>
        </div>
        <div className="border rounded-xl p-5 flex flex-col gap-1">
          <div className="flex items-center gap-2 text-muted-foreground">
            <LayoutList size={15} />
            <span className="text-xs font-medium uppercase tracking-wide">Lijstjes</span>
          </div>
          <p className="text-3xl font-bold">{lijstjes?.length ?? 0}</p>
        </div>
        <div className="border rounded-xl p-5 flex flex-col gap-1">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ListChecks size={15} />
            <span className="text-xs font-medium uppercase tracking-wide">Items</span>
          </div>
          <p className="text-3xl font-bold">{totaalItems}</p>
        </div>
        <div className="border rounded-xl p-5 flex flex-col gap-1">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ThumbsUp size={15} />
            <span className="text-xs font-medium uppercase tracking-wide">Stemmen</span>
          </div>
          <p className="text-3xl font-bold">{totaalStemmen}</p>
        </div>
      </div>

      {/* Reacties */}
      {(reacties?.length ?? 0) > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-semibold text-lg">Reacties van {gebruikersnaam}</h2>
          <div className="flex flex-col gap-2">
            {reacties!.map((r) => {
              const lijstje = (r.items as any)?.lijstjes;
              const href = lijstje ? `/${lijstje.categorie_slug}/${lijstje.slug}` : null;
              return (
                <div key={r.id} className="border rounded-xl px-4 py-3 flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <MessageSquare size={12} />
                    <span>Over <span className="font-medium text-foreground">{(r.items as any)?.naam}</span></span>
                    {href && (
                      <Link href={href} className="ml-auto hover:underline text-primary">→ bekijk lijstje</Link>
                    )}
                  </div>
                  <p className="text-sm">{r.inhoud}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(r.aangemaakt_op).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" })}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Lijstjes */}
      <section className="flex flex-col gap-4">
        <h2 className="font-semibold text-lg">
          Lijstjes van {gebruikersnaam}
        </h2>
        {(lijstjes?.length ?? 0) === 0 ? (
          <p className="text-sm text-muted-foreground">Nog geen lijstjes gemaakt.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {lijstjes!.map((l) => (
              <LijstjeKaart key={l.id} l={l as any} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default async function ProfielPagina({ params }: Props) {
  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <Suspense>
        <ProfielInhoud params={params} />
      </Suspense>
    </main>
  );
}
