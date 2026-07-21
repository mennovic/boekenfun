"use client";

import { useTransition } from "react";
import { herGenereerAfbeelding } from "@/app/[categorie]/[slug]/actions";
import { Button } from "@/components/ui/button";
import { RefreshCw, Loader2 } from "lucide-react";

type Props = {
  lijstjeId: number;
  titel: string;
  categorieNaam: string | null;
  categorieSlug: string;
  lijstjeSlug: string;
};

export function AfbeeldingKnop({ lijstjeId, titel, categorieNaam, categorieSlug, lijstjeSlug }: Props) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(() =>
          herGenereerAfbeelding(lijstjeId, titel, categorieNaam, categorieSlug, lijstjeSlug)
        )
      }
      className="gap-2"
    >
      {pending ? (
        <Loader2 size={14} className="animate-spin" />
      ) : (
        <RefreshCw size={14} />
      )}
      {pending ? "Genereren… (even geduld)" : "Andere afbeelding"}
    </Button>
  );
}
