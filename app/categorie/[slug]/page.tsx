export const dynamic = "force-dynamic";
import { createClient } from "@/lib/supabase/server";
import { Nav } from "@/components/nav";
import { LijstjeKaart } from "@/components/lijstje-kaart";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("categorieen")
    .select("naam")
    .eq("slug", slug)
    .single();

  if (!data) return { title: "Categorie niet gevonden" };

  return {
    title: `${data.naam} lijstjes — Boekenfun`,
    description: `Bekijk alle top 10 lijstjes in de categorie ${data.naam}.`,
  };
}

async function CategorieInhoud({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: categorie } = await supabase
    .from("categorieen")
    .select("id, naam, slug")
    .eq("slug", slug)
    .single();

  if (!categorie) notFound();

  const { data: lijstjes } = await supabase
    .from("lijstjes")
    .select("id, titel, omschrijving, slug, categorie_slug, afbeelding_url, categorieen(naam), gebruikers(gebruikersnaam)")
    .eq("categorie_id", categorie.id)
    .order("aangemaakt_op", { ascending: false });

  return (
    <div className="max-w-5xl mx-auto w-full px-5 py-12 flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <Link
          href="/categorieen"
          className="text-xs text-muted-foreground hover:underline underline-offset-4"
        >
          ← Alle categorieën
        </Link>
        <h1 className="text-2xl font-bold">{categorie.naam}</h1>
        <p className="text-muted-foreground text-sm">
          {lijstjes?.length
            ? `${lijstjes.length} lijstje${lijstjes.length !== 1 ? "s" : ""}`
            : "Nog geen lijstjes in deze categorie"}
        </p>
      </div>

      {lijstjes && lijstjes.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lijstjes.map((l) => (
            <LijstjeKaart key={l.id} l={l as any} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-muted-foreground">
            Nog niemand heeft een lijstje aangemaakt in deze categorie.
          </p>
          <Link
            href="/lijstjes/nieuw"
            className="self-start bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:opacity-90"
          >
            Wees de eerste
          </Link>
        </div>
      )}
    </div>
  );
}

export default function CategoriePagina({ params }: Props) {
  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <Suspense>
        <CategorieInhoud params={params} />
      </Suspense>
    </main>
  );
}
