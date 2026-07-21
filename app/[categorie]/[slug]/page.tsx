export const dynamic = "force-dynamic";
import { createClient } from "@/lib/supabase/server";
import { Nav } from "@/components/nav";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { wilsonScore } from "@/lib/wilson";
import { ItemKaart } from "@/components/item-kaart";
import { ItemToevoegenForm } from "@/components/item-toevoegen-form";
import { AfbeeldingKnop } from "@/components/afbeelding-knop";
import { AfbeeldingUploadKnop } from "@/components/afbeelding-upload-knop";
import { controleerAdmin } from "@/lib/admin";
import { LijstjeOmschrijving } from "@/components/lijstje-omschrijving";
import { LijstjeKaart } from "@/components/lijstje-kaart";

type Props = { params: Promise<{ categorie: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("lijstjes")
    .select("titel, omschrijving")
    .eq("slug", slug)
    .single();
  if (!data) return { title: "Lijstje niet gevonden" };
  return {
    title: `${data.titel} — Boekenfun`,
    description: data.omschrijving ?? `Bekijk en stem op: ${data.titel}`,
  };
}

async function LijstjeInhoud({ params }: { params: Promise<{ categorie: string; slug: string }> }) {
  const { categorie: categorieSlug, slug } = await params;

  const supabase = await createClient();

  const { data: authData } = await supabase.auth.getClaims();
  const userId = authData?.claims?.sub ?? null;

  const { data: lijstje } = await supabase
    .from("lijstjes")
    .select(`
      id, titel, omschrijving, aangemaakt_op, maker_id, categorie_slug, afbeelding_url,
      categorieen ( naam, slug ),
      gebruikers ( gebruikersnaam )
    `)
    .eq("slug", slug)
    .single();

  if (!lijstje) notFound();

  // Weergave bijhouden
  await supabase.rpc("verhoog_weergaven", { p_lijstje_id: lijstje.id });

  // Vergelijkbare lijstjes: zelfde categorie, populairste eerst
  const { data: vergelijkbaar } = await supabase
    .from("lijstjes")
    .select("id, titel, omschrijving, slug, categorie_slug, afbeelding_url, categorieen(naam), gebruikers(gebruikersnaam)")
    .eq("categorie_slug", lijstje.categorie_slug ?? categorieSlug)
    .eq("verborgen", false)
    .neq("id", lijstje.id)
    .order("weergaven", { ascending: false })
    .limit(4);

  const { data: itemsRaw } = await supabase
    .from("items")
    .select(`
      id, naam, omschrijving, bol_product_id,
      stemmen ( id, richting, gebruiker_id )
    `)
    .eq("lijstje_id", lijstje.id);

  // Reacties per item ophalen
  const itemIds = (itemsRaw ?? []).map((i) => i.id);
  const { data: reactiesRaw } = itemIds.length > 0
    ? await supabase
        .from("reacties")
        .select("id, inhoud, aangemaakt_op, gebruiker_id, item_id, gebruikers(gebruikersnaam)")
        .in("item_id", itemIds)
        .eq("verborgen", false)
        .order("aangemaakt_op", { ascending: true })
    : { data: [] };

  let magStemmen = false;
  if (userId) {
    const { data: profiel } = await supabase
      .from("gebruikers")
      .select("id")
      .eq("id", userId)
      .maybeSingle();
    magStemmen = !!profiel;
  }

  const items = (itemsRaw ?? [])
    .map((item) => {
      const stemmen = (item.stemmen ?? []) as { id: number; richting: number; gebruiker_id: string }[];
      const omhoog = stemmen.filter((s) => s.richting === 1).length;
      const omlaag = stemmen.filter((s) => s.richting === -1).length;
      const totaal = omhoog + omlaag;
      const eigenStem = userId ? stemmen.find((s) => s.gebruiker_id === userId) : null;

      return {
        id: item.id,
        naam: item.naam,
        omschrijving: item.omschrijving as string | null,
        bol_product_id: (item as any).bol_product_id as string | null,
        reacties: (reactiesRaw ?? []).filter((r: any) => r.item_id === item.id).map((r: any) => ({
          id: r.id,
          inhoud: r.inhoud,
          aangemaakt_op: r.aangemaakt_op,
          gebruiker_id: r.gebruiker_id,
          gebruikers: r.gebruikers,
        })),
        omhoog,
        omlaag,
        totaal,
        wilson: wilsonScore(omhoog, totaal),
        stemId: eigenStem?.id ?? null,
        stemRichting: eigenStem?.richting ?? null,
      };
    })
    .sort((a, b) => {
      if (b.wilson !== a.wilson) return b.wilson - a.wilson;
      return b.totaal - a.totaal;
    });

  const isAdmin = await controleerAdmin();
  const isMaker = userId === lijstje.maker_id || isAdmin;
  const categorie = lijstje.categorieen as any;

  return (
    <div className="max-w-2xl mx-auto w-full px-5 py-12 flex flex-col gap-8">

      {/* Hero-afbeelding */}
      {lijstje.afbeelding_url && (
        <div className="relative w-full aspect-video rounded-xl overflow-hidden">
          <Image
            src={lijstje.afbeelding_url}
            alt={`Illustratie bij: ${lijstje.titel}`}
            fill
            sizes="(max-width: 672px) 100vw, 672px"
            className="object-cover"
            priority
          />
        </div>
      )}

      {/* Koptekst */}
      <div className="flex flex-col gap-2">
        {categorie?.naam && (
          <Link
            href={`/categorie/${categorie.slug}`}
            className="text-xs text-muted-foreground uppercase tracking-wide hover:underline"
          >
            {categorie.naam}
          </Link>
        )}
        <h1 className="text-3xl font-bold">{lijstje.titel}</h1>
        <LijstjeOmschrijving
          lijstjeId={lijstje.id}
          categorieSlug={lijstje.categorie_slug ?? categorieSlug}
          lijstjeSlug={slug}
          titel={lijstje.titel}
          omschrijving={lijstje.omschrijving}
          isMaker={isMaker}
        />
        <div className="flex items-center gap-3 flex-wrap">
          <p className="text-xs text-muted-foreground">
            Gemaakt door{" "}
            {(lijstje.gebruikers as any)?.gebruikersnaam ? (
              <Link
                href={`/profiel/${(lijstje.gebruikers as any).gebruikersnaam}`}
                className="font-medium hover:underline"
              >
                {(lijstje.gebruikers as any).gebruikersnaam}
              </Link>
            ) : (
              <span className="font-medium italic">Verwijderde gebruiker</span>
            )}
            {" · "}
            {new Date(lijstje.aangemaakt_op).toLocaleDateString("nl-NL", {
              day: "numeric", month: "long", year: "numeric",
            })}
          </p>
          {isMaker && (
            <AfbeeldingKnop
              lijstjeId={lijstje.id}
              titel={lijstje.titel}
              categorieNaam={categorie?.naam ?? null}
              categorieSlug={lijstje.categorie_slug ?? categorieSlug}
              lijstjeSlug={slug}
            />
          )}
          {isAdmin && (
            <AfbeeldingUploadKnop
              lijstjeId={lijstje.id}
              lijstjeSlug={slug}
              categorieSlug={lijstje.categorie_slug ?? categorieSlug}
            />
          )}
        </div>
      </div>

      {/* Item toevoegen — alleen voor de maker */}
      {isMaker && (
        <ItemToevoegenForm
          lijstjeId={lijstje.id}
          categorieSlug={lijstje.categorie_slug ?? categorieSlug}
          lijstjeSlug={slug}
          lijstjeTitel={lijstje.titel}
          categorieNaam={categorie?.naam ?? null}
          bestaandeNamen={items.map((i) => i.naam)}
        />
      )}

      {/* Itemlijst */}
      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold text-lg">
            {items.length > 0 ? `${items.length} item${items.length !== 1 ? "s" : ""}` : "Items"}
          </h2>
          {!magStemmen && !userId && (
            <Link href="/auth/login" className="text-xs text-muted-foreground hover:underline">
              Log in om te stemmen
            </Link>
          )}
        </div>

        {items.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            {isMaker
              ? "Voeg hierboven het eerste item toe."
              : "Dit lijstje heeft nog geen items."}
          </p>
        ) : (
          <ol className="flex flex-col gap-3">
            {items.map((item, index) => (
              <ItemKaart
                key={item.id}
                item={item}
                positie={index + 1}
                categorieSlug={lijstje.categorie_slug ?? categorieSlug}
                lijstjeSlug={slug}
                lijstjeTitel={lijstje.titel}
                magStemmen={magStemmen}
                isMaker={isMaker}
                isAdmin={isAdmin}
                userId={userId}
                reacties={item.reacties}
              />
            ))}
          </ol>
        )}
      </section>

      {/* Vergelijkbare lijstjes */}
      {vergelijkbaar && vergelijkbaar.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-semibold text-lg">Vergelijkbare lijstjes</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {vergelijkbaar.map((l) => (
              <LijstjeKaart key={l.id} l={l as any} />
            ))}
          </div>
        </section>
      )}

      <Link
        href="/lijstjes"
        className="text-sm text-muted-foreground hover:underline underline-offset-4 self-start"
      >
        ← Alle lijstjes
      </Link>
    </div>
  );
}

export default async function LijstjePagina({ params }: Props) {
  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <Suspense>
        <LijstjeInhoud params={params} />
      </Suspense>
    </main>
  );
}
