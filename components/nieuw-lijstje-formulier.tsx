"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { TitelOmschrijvingVelden } from "@/components/titel-omschrijving-velden";
import { maakLijstje } from "@/app/lijstjes/actions";
import { AFBEELDING_STIJLEN, STANDAARD_STIJL_ID } from "@/lib/afbeelding-stijlen";

type Categorie = { id: number; naam: string };

export function NieuwLijstjeFormulier({ categorieen }: { categorieen: Categorie[] | null }) {
  const [fout, setFout] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [gekozenStijl, setGekozenStijl] = useState(STANDAARD_STIJL_ID);

  function handleSubmit(formData: FormData) {
    setFout(null);
    formData.set("afbeelding_stijl", gekozenStijl);
    startTransition(async () => {
      const resultaat = await maakLijstje(formData);
      if (resultaat?.fout) setFout(resultaat.fout);
    });
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-6">
      <TitelOmschrijvingVelden />

      <div className="flex flex-col gap-2">
        <Label htmlFor="categorie_id">Categorie</Label>
        <select
          id="categorie_id"
          name="categorie_id"
          className="border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">— Geen categorie —</option>
          {categorieen?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.naam}
            </option>
          ))}
        </select>
      </div>

      {/* Stijlkiezer */}
      <div className="flex flex-col gap-3">
        <Label>Afbeeldingsstijl</Label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {AFBEELDING_STIJLEN.map((stijl) => {
            const actief = gekozenStijl === stijl.id;
            return (
              <button
                key={stijl.id}
                type="button"
                onClick={() => setGekozenStijl(stijl.id)}
                className="flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 text-left transition-all cursor-pointer"
                style={{
                  borderColor: actief ? "#f97316" : "hsl(var(--border))",
                  background: actief ? "#fff7ed" : "hsl(var(--card))",
                }}
              >
                <span className="text-xs font-semibold leading-tight text-center" style={{ color: actief ? "#c2410c" : "hsl(var(--foreground))" }}>
                  {stijl.naam}
                </span>
                <span className="text-xs text-center leading-tight" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {stijl.omschrijving}
                </span>
              </button>
            );
          })}
        </div>
        <input type="hidden" name="afbeelding_stijl" value={gekozenStijl} />
      </div>

      <p className="text-xs text-muted-foreground">
        Na het aanmaken wordt automatisch een afbeelding in jouw gekozen stijl gegenereerd. Dit duurt 10–25 seconden.
      </p>

      {fout && <p className="text-sm text-red-500">{fout}</p>}

      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Bezig…" : "Lijstje aanmaken"}
      </Button>
    </form>
  );
}
