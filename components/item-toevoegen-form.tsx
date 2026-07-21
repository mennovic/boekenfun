"use client";

import { useRef, useTransition, useState, useEffect } from "react";
import { voegItemToe, haalSuggesties, genereerItemOmschrijving } from "@/app/[categorie]/[slug]/actions";
import { Plus, Check, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  lijstjeId: number;
  categorieSlug: string;
  lijstjeSlug: string;
  lijstjeTitel: string;
  categorieNaam: string | null;
  bestaandeNamen: string[];
};

export function ItemToevoegenForm({
  lijstjeId,
  categorieSlug,
  lijstjeSlug,
  lijstjeTitel,
  categorieNaam,
  bestaandeNamen,
}: Props) {
  const [pending, startTransition] = useTransition();
  const [suggestiePending, setSuggestiePending] = useState(true);
  const [naam, setNaam] = useState("");
  const [omschrijving, setOmschrijving] = useState("");
  const [omschrijvingPending, startOmschrijvingTransition] = useTransition();
  const [suggesties, setSuggesties] = useState<string[]>([]);
  const [toegevoegd, setToegevoegd] = useState<Set<string>>(new Set(bestaandeNamen));
  const [suggestieToevoegPending, setSuggestieToevoegPending] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setSuggestiePending(true);
    haalSuggesties(lijstjeTitel, categorieNaam, bestaandeNamen).then((s) => {
      setSuggesties(s);
      setSuggestiePending(false);
    });
  }, []);

  function handleNaamChange(e: React.ChangeEvent<HTMLInputElement>) {
    setNaam(e.target.value);
  }

  function handleGenereerOmschrijving() {
    if (!naam.trim()) return;
    startOmschrijvingTransition(async () => {
      const tekst = await genereerItemOmschrijving(naam.trim(), lijstjeTitel);
      if (tekst) setOmschrijving(tekst);
    });
  }

  function handleSubmit(formData: FormData) {
    const ingevoerdNaam = (formData.get("naam") as string).trim();
    startTransition(async () => {
      await voegItemToe(lijstjeId, categorieSlug, lijstjeSlug, formData);
      formRef.current?.reset();
      setNaam("");
      setOmschrijving("");
      setToegevoegd((prev) => new Set([...prev, ingevoerdNaam]));
    });
  }

  async function handleSuggestieKlik(suggestie: string) {
    if (toegevoegd.has(suggestie) || suggestieToevoegPending) return;
    setSuggestieToevoegPending(suggestie);
    const fd = new FormData();
    fd.append("naam", suggestie);

    const omschrijving = await genereerItemOmschrijving(suggestie, lijstjeTitel);
    if (omschrijving) fd.append("omschrijving", omschrijving);

    await voegItemToe(lijstjeId, categorieSlug, lijstjeSlug, fd);
    setToegevoegd((prev) => new Set([...prev, suggestie]));
    setSuggestieToevoegPending(null);
  }

  return (
    <div className="flex flex-col gap-4">

      {/* Suggesties */}
      <div className="border rounded-xl p-5 bg-muted/40 flex flex-col gap-3">
        <div className="flex items-center gap-1.5 text-sm font-semibold">
          <Sparkles size={14} className="text-yellow-500" />
          Suggesties — klik om toe te voegen
        </div>

        {suggestiePending ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={14} className="animate-spin" />
            Suggesties laden…
          </div>
        ) : suggesties.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Geen suggesties beschikbaar.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {suggesties.map((s) => {
              const al = toegevoegd.has(s);
              const bezig = suggestieToevoegPending === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSuggestieKlik(s)}
                  disabled={al || !!suggestieToevoegPending}
                  className={`
                    inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm transition-all
                    ${al
                      ? "bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400 cursor-default"
                      : "bg-background hover:bg-primary hover:text-primary-foreground hover:border-primary cursor-pointer border-border"
                    }
                  `}
                >
                  {bezig ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : al ? (
                    <Check size={12} />
                  ) : (
                    <Plus size={12} />
                  )}
                  {s}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Handmatig toevoegen */}
      <form ref={formRef} action={handleSubmit} className="flex flex-col gap-4 border rounded-xl p-5 bg-muted/40">
        <p className="text-sm font-semibold">Zelf toevoegen</p>

        <Input
          name="naam"
          type="text"
          required
          maxLength={200}
          placeholder="Naam van het item"
          value={naam}
          onChange={handleNaamChange}
        />
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-end">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleGenereerOmschrijving}
              disabled={omschrijvingPending || !naam.trim()}
              className="h-6 gap-1 text-xs text-muted-foreground"
            >
              {omschrijvingPending ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
              Genereer met AI
            </Button>
          </div>
          <Input
            name="omschrijving"
            type="text"
            maxLength={500}
            placeholder="Korte toelichting (optioneel)"
            value={omschrijving}
            onChange={(e) => setOmschrijving(e.target.value)}
          />
        </div>

        <Button type="submit" disabled={pending} size="sm" className="self-start gap-1.5">
          <Plus size={14} />
          {pending ? "Toevoegen…" : "Toevoegen"}
        </Button>
      </form>
    </div>
  );
}
