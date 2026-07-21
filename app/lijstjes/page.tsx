export const dynamic = "force-dynamic";
import { createClient } from "@/lib/supabase/server";
import { Nav } from "@/components/nav";
import { LijstjeKaart } from "@/components/lijstje-kaart";
import Link from "next/link";
import { Suspense } from "react";

export const metadata = {
  title: "Alle lijstjes — Boekenfun",
  description: "Bekijk alle top 10 lijstjes en stem op je favorieten.",
};

async function LijstjesInhoud() {
  const supabase = await createClient();

  const { data: lijstjes } = await supabase
    .from("lijstjes")
    .select("id, titel, omschrijving, slug, categorie_slug, afbeelding_url, categorieen(naam), gebruikers(gebruikersnaam)")
    .order("aangemaakt_op", { ascending: false });

  return (
    <>
      {!lijstjes || lijstjes.length === 0 ? (
        <p className="text-muted-foreground">
          Er zijn nog geen lijstjes. Wees de eerste!
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lijstjes.map((l) => (
            <LijstjeKaart key={l.id} l={l as any} />
          ))}
        </div>
      )}
    </>
  );
}

export default function LijstjesOverzicht() {
  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <div className="max-w-5xl mx-auto w-full px-5 py-12 flex flex-col gap-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Alle lijstjes</h1>
          <Link
            href="/lijstjes/nieuw"
            className="bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:opacity-90"
          >
            Lijstje maken
          </Link>
        </div>
        <Suspense fallback={<p className="text-muted-foreground">Laden...</p>}>
          <LijstjesInhoud />
        </Suspense>
      </div>
    </main>
  );
}

