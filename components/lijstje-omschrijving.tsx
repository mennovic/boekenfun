"use client";

import { useState, useTransition } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Pencil, Check, X, Sparkles, Loader2 } from "lucide-react";
import { bewerkLijstjeOmschrijving, genereerLijstjeOmschrijving } from "@/app/lijstjes/actions";

type Props = {
  lijstjeId: number;
  categorieSlug: string;
  lijstjeSlug: string;
  titel: string;
  omschrijving: string | null;
  isMaker: boolean;
};

export function LijstjeOmschrijving({ lijstjeId, categorieSlug, lijstjeSlug, titel, omschrijving, isMaker }: Props) {
  const [bewerkMode, setBewerkMode] = useState(false);
  const [tekst, setTekst] = useState(omschrijving ?? "");
  const [fout, setFout] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [genereerPending, startGenereerTransition] = useTransition();

  function handleOpslaan() {
    setFout(null);
    startTransition(async () => {
      const resultaat = await bewerkLijstjeOmschrijving(lijstjeId, categorieSlug, lijstjeSlug, tekst);
      if (resultaat?.fout) {
        setFout(resultaat.fout);
        return;
      }
      setBewerkMode(false);
    });
  }

  function handleGenereer() {
    startGenereerTransition(async () => {
      const resultaat = await genereerLijstjeOmschrijving(titel);
      if (resultaat) setTekst(resultaat);
    });
  }

  if (!isMaker && !omschrijving) return null;

  if (bewerkMode) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-end">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleGenereer}
            disabled={genereerPending}
            className="h-6 gap-1 text-xs text-muted-foreground"
          >
            {genereerPending ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
            Genereer met AI
          </Button>
        </div>
        <Textarea
          value={tekst}
          onChange={(e) => setTekst(e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="Geef een korte uitleg over dit lijstje"
          className="resize-none"
        />
        {fout && <p className="text-sm text-red-500">{fout}</p>}
        <div className="flex gap-2">
          <Button type="button" size="sm" onClick={handleOpslaan} disabled={pending} className="gap-1">
            <Check size={13} />
            {pending ? "Opslaan…" : "Opslaan"}
          </Button>
          <Button
            type="button" size="sm" variant="outline"
            onClick={() => { setBewerkMode(false); setTekst(omschrijving ?? ""); setFout(null); }}
            className="gap-1"
          >
            <X size={13} />
            Annuleren
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 group">
      {omschrijving ? (
        <p className="text-muted-foreground flex-1">{omschrijving}</p>
      ) : (
        isMaker && <p className="text-muted-foreground/60 italic flex-1">Geen omschrijving toegevoegd.</p>
      )}
      {isMaker && (
        <Button
          variant="ghost" size="icon"
          onClick={() => setBewerkMode(true)}
          title="Omschrijving bewerken"
          className="h-6 w-6 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <Pencil size={12} />
        </Button>
      )}
    </div>
  );
}
