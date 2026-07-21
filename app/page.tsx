export const dynamic = "force-dynamic";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Flame, Clock, Trophy, MessageSquare } from "lucide-react";
import { HomepageZoekbalk } from "@/components/homepage-zoekbalk";

async function HomeInhoud() {
  const supabase = await createClient();

  const [
    { data: lijstjes },
    { data: populair },
    { data: categorieen },
    { data: topUsers },
    { data: reacties },
  ] = await Promise.all([
    supabase
      .from("lijstjes")
      .select("id, titel, slug, categorie_slug, afbeelding_url, categorieen(naam), gebruikers(gebruikersnaam)")
      .eq("verborgen", false)
      .order("aangemaakt_op", { ascending: false })
      .limit(8),
    supabase
      .from("lijstjes")
      .select("id, titel, slug, categorie_slug, afbeelding_url, weergaven, categorieen(naam)")
      .eq("verborgen", false)
      .order("weergaven", { ascending: false })
      .limit(8),
    supabase.from("categorieen").select("id, naam, slug").order("naam"),
    supabase.from("gebruikers").select("gebruikersnaam, punten").order("punten", { ascending: false }).limit(5),
    supabase
      .from("reacties")
      .select("id, inhoud, aangemaakt_op, gebruikers(gebruikersnaam), items(naam, lijstjes(titel, slug, categorie_slug))")
      .eq("verborgen", false)
      .order("aangemaakt_op", { ascending: false })
      .limit(5),
  ]);

  const heeftPopulair = populair && populair.some((l) => (l as any).weergaven > 0);

  return (
    <div className="flex-1 max-w-5xl mx-auto w-full px-5 py-10 flex flex-col gap-10">

      {/* Categorieën pills */}
      {categorieen && categorieen.length > 0 && (
        <section className="flex flex-wrap gap-2 justify-center">
          {categorieen.map((c) => (
            <Link
              key={c.id}
              href={`/categorie/${c.slug}`}
              className="px-4 py-1.5 rounded-full text-sm font-medium border border-border bg-card hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors"
            >
              {c.naam}
            </Link>
          ))}
        </section>
      )}

      {/* Populaire lijstjes */}
      {heeftPopulair && (
        <section className="rounded-2xl border border-border bg-card p-6 flex flex-col gap-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame size={20} className="text-orange-500" />
              <h2 className="text-xl font-semibold">Populair</h2>
            </div>
            <Link href="/lijstjes" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1">
              Alle lijstjes <ChevronRight size={14} />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
            {populair!.map((l, i) => (
              <Link
                key={l.id}
                href={`/${l.categorie_slug ?? "overig"}/${l.slug}`}
                className={[
                  "group flex flex-col rounded-xl border border-border bg-background overflow-hidden hover:border-primary/40 transition-colors",
                  i === 0 ? "lg:col-span-2" : "",
                ].join(" ")}
              >
                <div className="overflow-hidden">
                  {l.afbeelding_url ? (
                    <img
                      src={l.afbeelding_url}
                      alt={l.titel}
                      className="w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      style={{ height: i === 0 ? 200 : i === 1 ? 200 : 130 }}
                    />
                  ) : (
                    <div className="w-full bg-muted" style={{ height: i === 0 ? 200 : i === 1 ? 200 : 130 }} />
                  )}
                </div>
                <div className="p-3 flex flex-col gap-0.5">
                  {(l as any).categorieen?.naam && (
                    <span className="text-xs text-muted-foreground">{(l as any).categorieen.naam}</span>
                  )}
                  <p className={`font-semibold leading-snug line-clamp-2 group-hover:text-primary transition-colors ${i === 0 ? "text-base" : "text-sm"}`}>
                    {l.titel}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Nieuwste lijstjes + Top users */}
      <div className="grid gap-6 lg:grid-cols-3">

        {lijstjes && lijstjes.length > 0 && (
          <section className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 flex flex-col gap-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock size={18} className="text-primary" />
                <h2 className="text-xl font-semibold">Nieuwste lijstjes</h2>
              </div>
              <Link href="/lijstjes" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1">
                Alle lijstjes <ChevronRight size={14} />
              </Link>
            </div>
            {/* 2-koloms kaartgrid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {lijstjes.map((l) => (
                <Link
                  key={l.id}
                  href={`/${l.categorie_slug ?? "overig"}/${l.slug}`}
                  className="group flex items-center gap-3 p-3 rounded-xl border border-border bg-background hover:border-primary/40 transition-colors"
                >
                  {l.afbeelding_url ? (
                    <img
                      src={l.afbeelding_url}
                      alt={l.titel}
                      className="w-14 h-14 rounded-lg object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-muted shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                      {l.titel}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                      {(l as any).categorieen?.naam ?? "Overig"}
                      {(l as any).gebruikers?.gebruikersnaam && ` · ${(l as any).gebruikers.gebruikersnaam}`}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {topUsers && topUsers.length > 0 && (
          <section className="rounded-2xl border border-border bg-card p-6 flex flex-col gap-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Trophy size={18} className="text-yellow-500" />
              <h2 className="text-xl font-semibold">Top gebruikers</h2>
            </div>
            <div className="flex flex-col gap-2">
              {topUsers.map((u, i) => (
                <Link
                  key={u.gebruikersnaam}
                  href={`/profiel/${u.gebruikersnaam}`}
                  className="flex items-center gap-3 p-3 rounded-xl border border-border bg-background hover:border-primary/40 transition-colors group"
                >
                  <span className="text-sm font-bold w-5 text-center" style={{ color: i === 0 ? "#f97316" : i === 1 ? "#94a3b8" : i === 2 ? "#b45309" : undefined }}>
                    {i + 1}
                  </span>
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0" style={{ background: "#ede9fe", color: "#4338ca" }}>
                    {u.gebruikersnaam.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">{u.gebruikersnaam}</p>
                    <p className="text-xs text-muted-foreground">{u.punten ?? 0} punten</p>
                  </div>
                </Link>
              ))}
            </div>
            <Link href="/ranking" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1">
              Volledige ranking <ChevronRight size={14} />
            </Link>
          </section>
        )}
      </div>

      {/* Laatste reacties */}
      {reacties && reacties.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-6 flex flex-col gap-5 shadow-sm">
          <div className="flex items-center gap-2">
            <MessageSquare size={18} className="text-muted-foreground" />
            <h2 className="text-xl font-semibold">Laatste reacties</h2>
          </div>
          <div className="flex flex-col divide-y divide-border">
            {reacties.map((r: any) => {
              const lijstje = r.items?.lijstjes;
              if (!lijstje) return null;
              const href = `/${lijstje.categorie_slug ?? "overig"}/${lijstje.slug}`;
              return (
                <div key={r.id} className="py-4 flex flex-col gap-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold" style={{ color: "#4338ca" }}>
                      {r.gebruikers?.gebruikersnaam ?? "Anoniem"}
                    </span>
                    <span className="text-xs text-muted-foreground">reageerde op</span>
                    <Link
                      href={href}
                      className="text-xs font-medium hover:text-primary transition-colors underline underline-offset-2"
                    >
                      {lijstje.titel}
                    </Link>
                    <span className="text-xs text-muted-foreground ml-auto">
                      {new Date(r.aangemaakt_op).toLocaleDateString("nl-NL", { day: "numeric", month: "short" })}
                    </span>
                  </div>
                  <p className="text-sm text-foreground/80 line-clamp-2 leading-relaxed">
                    &ldquo;{r.inhoud}&rdquo;
                  </p>
                  <Link href={href} className="text-xs text-primary hover:underline self-start flex items-center gap-0.5 mt-0.5">
                    Bekijk lijstje <ChevronRight size={12} />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

    </div>
  );
}

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col">
      <Nav />

      <section className="w-full bg-primary">
        <div className="max-w-5xl mx-auto w-full px-5 py-14 flex flex-col items-center text-center gap-6">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl text-primary-foreground">
            Jouw top 10 boeken, gerangschikt door iedereen
          </h1>
          <p className="text-lg max-w-xl text-primary-foreground/80">
            Maak lijstjes over je favoriete boeken en laat bezoekers stemmen op hun favorieten.
          </p>
          <HomepageZoekbalk />
          <Link href="/lijstjes/nieuw" className="text-sm font-medium mt-1 underline underline-offset-4 text-primary-foreground/80 hover:text-primary-foreground transition-colors">
            Of maak zelf een lijstje
          </Link>
        </div>
      </section>

      <Suspense fallback={<div className="max-w-5xl mx-auto w-full px-5 py-10 text-muted-foreground text-sm">Laden...</div>}>
        <HomeInhoud />
      </Suspense>

      <Footer />
    </main>
  );
}
