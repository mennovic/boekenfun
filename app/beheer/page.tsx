export const dynamic = "force-dynamic";
import { createClient } from "@/lib/supabase/server";
import { controleerAdmin } from "@/lib/admin";
import { Nav } from "@/components/nav";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import Link from "next/link";
import {
  verbergInhoud,
  herstelInhoud,
  verwijderInhoud,
  blokkeerGebruiker,
  handelMeldingAf,
  adminVerwijderLijstje,
} from "./actions";

export const metadata = { title: "Beheer — Boekenfun" };

type Melding = {
  id: number;
  type: "lijstje" | "item" | "reactie";
  object_id: number;
  reden: string;
  toelichting: string | null;
  aangemaakt_op: string;
  afgehandeld: boolean;
  melder_id: string | null;
  object_preview?: string | null;
  maker_id?: string | null;
  maker_naam?: string | null;
  object_verborgen?: boolean;
};

const labelType = { lijstje: "Lijstje", item: "Item", reactie: "Reactie" } as const;

const badgeKleur = {
  lijstje: "default",
  item: "secondary",
  reactie: "outline",
} as const;

async function BeheerInhoud() {
  const isAdmin = await controleerAdmin();
  if (!isAdmin) redirect("/");

  const supabase = await createClient();

  const { data: alleReacties } = await supabase
    .from("reacties")
    .select("id, inhoud, aangemaakt_op, verborgen, item_id, gebruikers(gebruikersnaam), items(naam, lijstjes(categorie_slug, slug))")
    .order("aangemaakt_op", { ascending: false })
    .limit(50);

  const { data: alleLijstjes } = await supabase
    .from("lijstjes")
    .select("id, titel, slug, categorie_slug, aangemaakt_op, gebruikers(gebruikersnaam)")
    .order("aangemaakt_op", { ascending: false });

  const { data: openMeldingen } = await supabase
    .from("meldingen")
    .select("*")
    .eq("afgehandeld", false)
    .order("aangemaakt_op", { ascending: false });

  const { data: afgehandeldMeldingen } = await supabase
    .from("meldingen")
    .select("*")
    .eq("afgehandeld", true)
    .order("aangemaakt_op", { ascending: false })
    .limit(20);

  const verrijkt: Melding[] = [];
  for (const m of openMeldingen ?? []) {
    let preview: string | null = null;
    let makerId: string | null = null;
    let makerNaam: string | null = null;
    let verborgen = false;

    if (m.type === "lijstje") {
      const { data } = await supabase
        .from("lijstjes")
        .select("titel, maker_id, verborgen, gebruikers(gebruikersnaam)")
        .eq("id", m.object_id)
        .maybeSingle();
      preview = data?.titel ?? "(verwijderd)";
      makerId = data?.maker_id ?? null;
      makerNaam = (data?.gebruikers as any)?.gebruikersnaam ?? null;
      verborgen = data?.verborgen ?? false;
    } else if (m.type === "item") {
      const { data } = await supabase
        .from("items")
        .select("naam, verborgen, lijstjes(maker_id, gebruikers(gebruikersnaam))")
        .eq("id", m.object_id)
        .maybeSingle();
      preview = data?.naam ?? "(verwijderd)";
      verborgen = data?.verborgen ?? false;
      makerId = (data?.lijstjes as any)?.maker_id ?? null;
      makerNaam = (data?.lijstjes as any)?.gebruikers?.gebruikersnaam ?? null;
    } else if (m.type === "reactie") {
      const { data } = await supabase
        .from("reacties")
        .select("inhoud, verborgen, gebruiker_id, gebruikers(gebruikersnaam)")
        .eq("id", m.object_id)
        .maybeSingle();
      preview = data?.inhoud?.slice(0, 80) ?? "(verwijderd)";
      verborgen = data?.verborgen ?? false;
      makerId = data?.gebruiker_id ?? null;
      makerNaam = (data?.gebruikers as any)?.gebruikersnaam ?? null;
    }

    verrijkt.push({ ...m, object_preview: preview, maker_id: makerId, maker_naam: makerNaam, object_verborgen: verborgen });
  }

  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <div className="max-w-4xl mx-auto w-full px-5 py-10 flex flex-col gap-8">

        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-bold">Beheer</h1>
          {verrijkt.length > 0 && (
            <Badge variant="destructive">{verrijkt.length} open</Badge>
          )}
        </div>

        {/* Open meldingen */}
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Openstaande meldingen</h2>

          {verrijkt.length === 0 && (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Geen openstaande meldingen.
              </CardContent>
            </Card>
          )}

          {verrijkt.map((m) => (
            <Card key={m.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start gap-3">
                  <Badge variant={badgeKleur[m.type]}>{labelType[m.type]}</Badge>
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-base font-semibold truncate">
                      {m.object_preview}
                    </CardTitle>
                    <CardDescription className="mt-0.5">
                      Maker: {m.maker_naam ?? "onbekend"} &nbsp;·&nbsp;
                      {new Date(m.aangemaakt_op).toLocaleDateString("nl-NL")}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="flex flex-col gap-3 pt-0">
                <div className="rounded-md bg-muted/50 px-3 py-2 text-sm">
                  <span className="font-medium">Reden: </span>{m.reden}
                  {m.toelichting && (
                    <p className="mt-1 text-muted-foreground italic">"{m.toelichting}"</p>
                  )}
                  {m.object_verborgen && (
                    <Badge variant="outline" className="mt-2 text-amber-600 border-amber-300">Al verborgen</Badge>
                  )}
                </div>

                <Separator />

                <div className="flex flex-wrap gap-2">
                  {!m.object_verborgen ? (
                    <form action={verbergInhoud.bind(null, m.type as any, m.object_id)}>
                      <Button type="submit" variant="outline" size="sm">Verbergen</Button>
                    </form>
                  ) : (
                    <form action={herstelInhoud.bind(null, m.type as any, m.object_id)}>
                      <Button type="submit" variant="outline" size="sm">Herstellen</Button>
                    </form>
                  )}

                  <form action={verwijderInhoud.bind(null, m.type as any, m.object_id)}>
                    <Button type="submit" variant="destructive" size="sm">Verwijderen</Button>
                  </form>

                  {m.maker_id && (
                    <form action={blokkeerGebruiker.bind(null, m.maker_id)}>
                      <Button type="submit" variant="destructive" size="sm">Gebruiker blokkeren</Button>
                    </form>
                  )}

                  <form action={handelMeldingAf.bind(null, m.id)} className="ml-auto">
                    <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground">
                      Afwijzen (geen actie)
                    </Button>
                  </form>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>

        {/* Alle reacties */}
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">
            Recente reacties
            <span className="ml-2 text-sm font-normal text-muted-foreground">(laatste 50)</span>
          </h2>
          <div className="flex flex-col gap-2">
            {(alleReacties ?? []).map((r) => {
              const lijstje = (r.items as any)?.lijstjes;
              const href = lijstje ? `/${lijstje.categorie_slug}/${lijstje.slug}` : null;
              return (
                <div key={r.id} className={`border rounded-lg px-4 py-3 flex gap-3 ${r.verborgen ? "opacity-40" : ""}`}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-sm font-medium">{(r.gebruikers as any)?.gebruikersnaam ?? "onbekend"}</span>
                      <span className="text-xs text-muted-foreground">over <span className="italic">{(r.items as any)?.naam}</span></span>
                      {href && <Link href={href} className="text-xs text-primary hover:underline">→ bekijk</Link>}
                      <span className="text-xs text-muted-foreground ml-auto">{new Date(r.aangemaakt_op).toLocaleDateString("nl-NL")}</span>
                    </div>
                    <p className="text-sm mt-1 line-clamp-2">{r.inhoud}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    {!r.verborgen ? (
                      <form action={verbergInhoud.bind(null, "reactie", r.id)}>
                        <Button type="submit" variant="outline" size="sm">Verbergen</Button>
                      </form>
                    ) : (
                      <form action={herstelInhoud.bind(null, "reactie", r.id)}>
                        <Button type="submit" variant="outline" size="sm">Herstellen</Button>
                      </form>
                    )}
                    <form action={verwijderInhoud.bind(null, "reactie", r.id)}>
                      <Button type="submit" variant="destructive" size="sm">Verwijder</Button>
                    </form>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Alle lijstjes */}
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">
            Alle lijstjes
            <span className="ml-2 text-sm font-normal text-muted-foreground">({alleLijstjes?.length ?? 0})</span>
          </h2>
          <div className="flex flex-col gap-2">
            {(alleLijstjes ?? []).map((l) => {
              const href = `/${l.categorie_slug ?? "overig"}/${l.slug}`;
              return (
                <div key={l.id} className="border rounded-lg px-4 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <Link href={href} className="font-medium text-sm hover:underline truncate block">
                      {l.titel}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {(l.gebruikers as any)?.gebruikersnaam ?? "onbekend"} &nbsp;·&nbsp;
                      {new Date(l.aangemaakt_op).toLocaleDateString("nl-NL")}
                    </p>
                  </div>
                  <Link href={href} className="shrink-0">
                    <Button variant="outline" size="sm">Bekijk / bewerk</Button>
                  </Link>
                  <form action={adminVerwijderLijstje.bind(null, l.id)} className="shrink-0">
                    <Button type="submit" variant="destructive" size="sm">Verwijder</Button>
                  </form>
                </div>
              );
            })}
          </div>
        </section>

        {/* Afgehandeld */}
        {(afgehandeldMeldingen?.length ?? 0) > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold text-muted-foreground">Afgehandeld (laatste 20)</h2>
            <div className="flex flex-col gap-2">
              {afgehandeldMeldingen!.map((m) => (
                <div key={m.id} className="border rounded-lg px-4 py-3 flex gap-3 items-center opacity-50">
                  <Badge variant="outline" className="text-xs">{labelType[m.type as keyof typeof labelType]}</Badge>
                  <p className="text-sm">{m.reden}</p>
                  <p className="text-xs text-muted-foreground ml-auto">
                    {new Date(m.aangemaakt_op).toLocaleDateString("nl-NL")}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

export default async function BeheerPagina() {
  return (
    <Suspense>
      <BeheerInhoud />
    </Suspense>
  );
}

