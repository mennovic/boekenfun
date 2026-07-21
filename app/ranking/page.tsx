export const dynamic = "force-dynamic";
import { createClient } from "@/lib/supabase/server";
import { Nav } from "@/components/nav";
import { Suspense } from "react";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

export const metadata = { title: "Ranking — Boekenfun" };

const MEDAILLES = ["🥇", "🥈", "🥉"];

async function RankingInhoud() {
  const supabase = await createClient();

  const { data: gebruikers } = await supabase
    .from("gebruikers")
    .select("id, gebruikersnaam, punten")
    .order("punten", { ascending: false })
    .limit(50);

  return (
    <div className="max-w-2xl mx-auto w-full px-5 py-12 flex flex-col gap-6">
      <div className="flex items-center gap-2">
        <Trophy size={24} className="text-yellow-500" />
        <h1 className="text-2xl font-bold">Ranking</h1>
      </div>
      <p className="text-sm text-muted-foreground -mt-4">
        Punten verdien je met het maken van lijstjes, stemmen en reacties plaatsen.
      </p>

      <div className="flex flex-col gap-2">
        {(gebruikers ?? []).map((g, index) => (
          <Link
            key={g.id}
            href={`/profiel/${g.gebruikersnaam}`}
            className={cn(
              "flex items-center gap-4 border rounded-xl px-4 py-3 hover:bg-muted/40 transition-colors",
              index < 3 && "bg-muted/30"
            )}
          >
            <span className="w-8 text-center text-lg font-bold text-muted-foreground tabular-nums shrink-0">
              {MEDAILLES[index] ?? index + 1}
            </span>
            <span className="flex-1 font-medium truncate">{g.gebruikersnaam}</span>
            <span className="text-sm font-bold text-primary tabular-nums shrink-0">
              {g.punten} punten
            </span>
          </Link>
        ))}

        {(gebruikers?.length ?? 0) === 0 && (
          <p className="text-sm text-muted-foreground">Nog geen gebruikers met punten.</p>
        )}
      </div>
    </div>
  );
}

export default function RankingPagina() {
  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <Suspense>
        <RankingInhoud />
      </Suspense>
    </main>
  );
}

