import Link from "next/link";
import Image from "next/image";
import { MeldKnop } from "@/components/meld-knop";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Lijstje = {
  id: number;
  titel: string;
  omschrijving: string | null;
  slug: string;
  categorie_slug: string | null;
  afbeelding_url?: string | null;
  categorieen: { naam: string } | null;
  gebruikers: { gebruikersnaam: string } | null;
};

export function LijstjeKaart({ l }: { l: Lijstje }) {
  const href = `/${l.categorie_slug ?? "overig"}/${l.slug}`;
  return (
    <Card className="group relative flex flex-col hover:shadow-md transition-shadow overflow-hidden">
      {/* Klikbaar deel → lijstje */}
      <Link href={href}>
        {/* Afbeelding */}
        {l.afbeelding_url ? (
          <div className="relative w-full h-36 overflow-hidden">
            <Image
              src={l.afbeelding_url}
              alt={`Illustratie bij: ${l.titel}`}
              fill
              className="object-cover group-hover:scale-105 transition-transform duration-300"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            />
          </div>
        ) : (
          <div className="w-full h-36 bg-muted/50 flex items-center justify-center text-4xl">
            📋
          </div>
        )}
      </Link>

      {/* Klikbaar deel → lijstje */}
      <Link href={href} className="flex-1">
        <CardContent className="p-4 flex flex-col gap-2 pb-2">
          {l.categorieen?.naam && (
            <Badge variant="secondary" className="self-start text-xs">
              {l.categorieen.naam}
            </Badge>
          )}
          <h2 className="font-semibold leading-snug group-hover:text-primary transition-colors line-clamp-2">
            {l.titel}
          </h2>
          {l.omschrijving && (
            <p className="text-sm text-muted-foreground line-clamp-2">
              {l.omschrijving}
            </p>
          )}
        </CardContent>
      </Link>

      {/* Maker-link — buiten de kaart-link zodat er geen geneste links zijn */}
      <div className="px-4 pb-4">
        {l.gebruikers?.gebruikersnaam ? (
          <Link
            href={`/profiel/${l.gebruikers.gebruikersnaam}`}
            className="text-xs text-muted-foreground hover:underline"
          >
            door {l.gebruikers.gebruikersnaam}
          </Link>
        ) : (
          <span className="text-xs text-muted-foreground italic">door verwijderde gebruiker</span>
        )}
      </div>

      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <MeldKnop type="lijstje" objectId={l.id} />
      </div>
    </Card>
  );
}
