"use client";

import { useTransition, useState, useRef } from "react";
import { stem, bewerkItem, verwijderItem, voegReactieToe, verwijderReactie, bewerkReactie, genereerItemOmschrijving, zoekBol } from "@/app/[categorie]/[slug]/actions";
import { ThumbsUp, ThumbsDown, Pencil, X, Check, Trash2, Send, Sparkles, Loader2, BookOpen, Search } from "lucide-react";
import { MeldKnop } from "@/components/meld-knop";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BolWidget } from "@/components/bol-widget";
import type { BolResultaat } from "@/lib/bol";
import { cn } from "@/lib/utils";
import Link from "next/link";

type Reactie = {
  id: number;
  inhoud: string;
  aangemaakt_op: string;
  gebruiker_id: string;
  gebruikers: { gebruikersnaam: string } | null;
};

type Props = {
  item: {
    id: number;
    naam: string;
    omschrijving: string | null;
    bol_product_id: string | null;
    omhoog: number;
    omlaag: number;
    stemId: number | null;
    stemRichting: number | null;
  };
  positie: number;
  categorieSlug: string;
  lijstjeSlug: string;
  lijstjeTitel: string;
  magStemmen: boolean;
  isMaker: boolean;
  isAdmin: boolean;
  userId: string | null;
  reacties: Reactie[];
};

export function ItemKaart({ item, positie, categorieSlug, lijstjeSlug, lijstjeTitel, magStemmen, isMaker, isAdmin, userId, reacties }: Props) {
  const boekRelevant = isAdmin;
  const [stemPending, startStemTransition] = useTransition();
  const [bewerkPending, startBewerkTransition] = useTransition();
  const [verwijderPending, startVerwijderTransition] = useTransition();
  const [reactiePending, startReactieTransition] = useTransition();
  const [omschrijvingPending, startOmschrijvingTransition] = useTransition();
  const [bewerkMode, setBewerkMode] = useState(false);
  const [bevestigVerwijder, setBevestigVerwijder] = useState(false);
  const [bewerkOmschrijving, setBewerkOmschrijving] = useState(item.omschrijving ?? "");
  const [bolZoekPending, startBolZoekTransition] = useTransition();
  const [bolResultaat, setBolResultaat] = useState<BolResultaat | null>(null);
  const [bolGekozenId, setBolGekozenId] = useState<string | null>(item.bol_product_id);
  const [bolHandmatig, setBolHandmatig] = useState(false);
  const [reactieBewerkId, setReactieBewerkId] = useState<number | null>(null);
  const [reactieBewerkTekst, setReactieBewerkTekst] = useState("");
  const [reactieBewerkFout, setReactieBewerkFout] = useState<string | null>(null);
  const [reactieBewerkPending, startReactieBewerkTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const score = item.omhoog - item.omlaag;
  const totaalStemmen = item.omhoog + item.omlaag;

  function handleStem(richting: 1 | -1) {
    if (!magStemmen || stemPending) return;
    startStemTransition(() =>
      stem(item.id, richting, item.stemId, item.stemRichting, categorieSlug, lijstjeSlug)
    );
  }

  function handleBewerk(formData: FormData) {
    startBewerkTransition(async () => {
      await bewerkItem(item.id, categorieSlug, lijstjeSlug, formData);
      setBewerkMode(false);
    });
  }

  function handleGenereerOmschrijving() {
    startOmschrijvingTransition(async () => {
      const tekst = await genereerItemOmschrijving(item.naam, lijstjeTitel);
      if (tekst) setBewerkOmschrijving(tekst);
    });
  }

  function handleBolZoek() {
    startBolZoekTransition(async () => {
      const res = await zoekBol(item.naam);
      setBolResultaat(res ?? null);
    });
  }

  function handleReactieBewerken(reactieId: number) {
    setReactieBewerkFout(null);
    startReactieBewerkTransition(async () => {
      const resultaat = await bewerkReactie(reactieId, categorieSlug, lijstjeSlug, reactieBewerkTekst);
      if (resultaat?.fout) {
        setReactieBewerkFout(resultaat.fout);
        return;
      }
      setReactieBewerkId(null);
    });
  }

  function handleReactie(formData: FormData) {
    startReactieTransition(async () => {
      await voegReactieToe(item.id, categorieSlug, lijstjeSlug, formData);
      formRef.current?.reset();
    });
  }

  if (bewerkMode) {
    return (
      <li className="border rounded-xl p-4 flex flex-col gap-3 bg-muted/30">
        <form action={handleBewerk} className="flex flex-col gap-2">
          <Input name="naam" type="text" required defaultValue={item.naam} maxLength={200} className="font-medium" />
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-end">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleGenereerOmschrijving}
                disabled={omschrijvingPending}
                className="h-6 gap-1 text-xs text-muted-foreground"
              >
                {omschrijvingPending ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                Genereer met AI
              </Button>
            </div>
            <Input
              name="omschrijving"
              type="text"
              value={bewerkOmschrijving}
              onChange={(e) => setBewerkOmschrijving(e.target.value)}
              maxLength={500}
              placeholder="Toelichting (optioneel)"
            />
          </div>
          {boekRelevant ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground font-medium">Bol.com-koppeling</p>
                <Button
                  type="button" size="sm" variant="ghost"
                  onClick={handleBolZoek}
                  disabled={bolZoekPending}
                  className="h-6 gap-1 text-xs text-muted-foreground"
                >
                  {bolZoekPending ? <Loader2 size={11} className="animate-spin" /> : <Search size={11} />}
                  Zoek opnieuw
                </Button>
              </div>

              {bolResultaat && (
                <div className="flex gap-3 items-center border rounded-lg p-3 bg-background">
                  {bolResultaat.afbeelding && (
                    <img src={bolResultaat.afbeelding} alt={bolResultaat.titel} className="w-12 h-16 object-cover rounded shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium line-clamp-2">{bolResultaat.titel}</p>
                  </div>
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <Button type="button" size="sm" onClick={() => { setBolGekozenId(bolResultaat.id); setBolResultaat(null); }} className="gap-1">
                      <Check size={12} /> Gebruik
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setBolResultaat(null)} className="gap-1 text-muted-foreground">
                      <X size={12} /> Sla over
                    </Button>
                  </div>
                </div>
              )}

              {bolGekozenId && !bolResultaat && (
                <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg">
                  <BookOpen size={15} className="text-blue-600 shrink-0" />
                  <span className="text-sm flex-1">Boek gekoppeld</span>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setBolGekozenId(null)} className="h-6 px-2 text-xs text-muted-foreground">
                    Verwijderen
                  </Button>
                </div>
              )}

              {bolHandmatig ? (
                <Input
                  type="text"
                  value={bolGekozenId ?? ""}
                  onChange={(e) => setBolGekozenId(e.target.value)}
                  placeholder="Plak de bol.com productlink…"
                  className="text-sm"
                />
              ) : (
                <button type="button" onClick={() => setBolHandmatig(true)} className="text-xs text-muted-foreground hover:underline self-start">
                  Of plak zelf een link
                </button>
              )}

              <input type="hidden" name="bol_product_id" value={bolGekozenId ?? ""} />
            </div>
          ) : (
            <input type="hidden" name="bol_product_id" value={item.bol_product_id ?? ""} />
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={bewerkPending} size="sm" className="gap-1">
              <Check size={13} />
              {bewerkPending ? "Opslaan…" : "Opslaan"}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setBewerkMode(false)} className="gap-1">
              <X size={13} />
              Annuleren
            </Button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="border rounded-xl overflow-hidden bg-card">
      {/* Bovenste rij: rang — naam — stemmen */}
      <div className="flex items-center gap-4 p-4">
        <span className="text-2xl font-bold text-muted-foreground w-8 shrink-0 text-center tabular-nums">
          {positie}
        </span>

        <span className="flex-1 font-semibold min-w-0 truncate">{item.naam}</span>

        <div className="flex items-center gap-2 shrink-0">
          {isMaker && !bevestigVerwijder && (
            <>
              <Button variant="ghost" size="icon" onClick={() => setBewerkMode(true)} title="Bewerken" className="h-8 w-8 text-muted-foreground">
                <Pencil size={14} />
              </Button>
              <Button
                variant="ghost" size="icon"
                onClick={() => setBevestigVerwijder(true)}
                title="Verwijderen"
                className="h-8 w-8 text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950"
              >
                <Trash2 size={14} />
              </Button>
            </>
          )}
          {isMaker && bevestigVerwijder && (
            <>
              <Button variant="ghost" size="sm" onClick={() => startVerwijderTransition(() => verwijderItem(item.id, categorieSlug, lijstjeSlug))} disabled={verwijderPending} className="h-8 px-2 text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-950">
                {verwijderPending ? "…" : "Verwijder"}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setBevestigVerwijder(false)} className="h-8 px-2 text-xs text-muted-foreground">
                Annuleer
              </Button>
            </>
          )}

          <MeldKnop type="item" objectId={item.id} />

          {/* Stemwidget — opvallende pil */}
          <div className="flex flex-col items-center gap-0.5">
            <div
              className={cn(
                "flex items-center gap-0.5 rounded-full p-1 border-2 transition-colors",
                score > 0
                  ? "bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-900"
                  : score < 0
                  ? "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900"
                  : "bg-muted/60 border-border"
              )}
            >
              <Button
                variant="ghost" size="icon"
                onClick={() => handleStem(1)}
                disabled={!magStemmen || stemPending}
                title={magStemmen ? "Omhoog stemmen" : "Log in om te stemmen"}
                className={cn(
                  "h-9 w-9 rounded-full",
                  item.stemRichting === 1
                    ? "text-green-600 bg-green-200/70 dark:bg-green-900 hover:bg-green-200"
                    : "text-muted-foreground hover:text-green-600 hover:bg-green-100 dark:hover:bg-green-950"
                )}
              >
                <ThumbsUp size={18} strokeWidth={2.5} />
              </Button>

              <span
                className={cn(
                  "text-lg font-extrabold w-9 text-center tabular-nums",
                  score > 0 ? "text-green-600" : score < 0 ? "text-red-500" : "text-muted-foreground"
                )}
              >
                {score > 0 ? `+${score}` : score}
              </span>

              <Button
                variant="ghost" size="icon"
                onClick={() => handleStem(-1)}
                disabled={!magStemmen || stemPending}
                title={magStemmen ? "Omlaag stemmen" : "Log in om te stemmen"}
                className={cn(
                  "h-9 w-9 rounded-full",
                  item.stemRichting === -1
                    ? "text-red-500 bg-red-200/70 dark:bg-red-900 hover:bg-red-200"
                    : "text-muted-foreground hover:text-red-500 hover:bg-red-100 dark:hover:bg-red-950"
                )}
              >
                <ThumbsDown size={18} strokeWidth={2.5} />
              </Button>
            </div>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {totaalStemmen} stem{totaalStemmen !== 1 ? "men" : ""}
            </span>
          </div>
        </div>
      </div>

      {/* Omschrijving — apart blok */}
      {item.omschrijving && (
        <div className="px-4 pb-4 -mt-1">
          <p className="text-sm text-muted-foreground bg-muted/40 rounded-lg px-3 py-2">
            {item.omschrijving}
          </p>
        </div>
      )}

      {/* Bol.com productwidget */}
      {item.bol_product_id && (
        <div className="border-t px-4 py-4 bg-muted/10">
          <p className="text-xs font-medium text-muted-foreground flex items-center gap-1 mb-2">
            <BookOpen size={12} />
            Bekijk op bol.com
          </p>
          <BolWidget productId={item.bol_product_id} />
        </div>
      )}

      {/* Reacties sectie — altijd zichtbaar */}
      <div className="border-t px-4 py-4 flex flex-col gap-4 bg-muted/20">

          {/* Bestaande reacties */}
          {reacties.length > 0 ? (
            <div className="flex flex-col gap-3">
              {reacties.map((r) => (
                <div key={r.id} className="flex gap-3">
                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0 mt-0.5">
                    {r.gebruikers?.gebruikersnaam?.[0]?.toUpperCase() ?? "?"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      {r.gebruikers?.gebruikersnaam ? (
                        <Link href={`/profiel/${r.gebruikers.gebruikersnaam}`} className="text-xs font-semibold hover:underline">
                          {r.gebruikers.gebruikersnaam}
                        </Link>
                      ) : (
                        <span className="text-xs font-semibold text-muted-foreground italic">Verwijderde gebruiker</span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {new Date(r.aangemaakt_op).toLocaleDateString("nl-NL", { day: "numeric", month: "short" })}
                      </span>
                    </div>
                    {reactieBewerkId === r.id ? (
                      <div className="flex flex-col gap-1.5 mt-1">
                        <Textarea
                          value={reactieBewerkTekst}
                          onChange={(e) => setReactieBewerkTekst(e.target.value)}
                          rows={2}
                          maxLength={2000}
                          className="text-sm resize-none"
                        />
                        {reactieBewerkFout && <p className="text-xs text-red-500">{reactieBewerkFout}</p>}
                        <div className="flex gap-1.5">
                          <Button type="button" size="sm" onClick={() => handleReactieBewerken(r.id)} disabled={reactieBewerkPending} className="h-7 gap-1 text-xs">
                            <Check size={11} />
                            {reactieBewerkPending ? "Opslaan…" : "Opslaan"}
                          </Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => { setReactieBewerkId(null); setReactieBewerkFout(null); }} className="h-7 gap-1 text-xs">
                            <X size={11} />
                            Annuleren
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm mt-0.5 whitespace-pre-wrap break-words">{r.inhoud}</p>
                    )}
                  </div>
                  <div className="flex items-start gap-1 shrink-0">
                    <MeldKnop type="reactie" objectId={r.id} />
                    {isAdmin && reactieBewerkId !== r.id && (
                      <Button
                        variant="ghost" size="icon"
                        onClick={() => { setReactieBewerkId(r.id); setReactieBewerkTekst(r.inhoud); setReactieBewerkFout(null); }}
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        title="Bewerken"
                      >
                        <Pencil size={12} />
                      </Button>
                    )}
                    {(userId === r.gebruiker_id || isMaker) && reactieBewerkId !== r.id && (
                      <Button
                        variant="ghost" size="icon"
                        onClick={() => startReactieTransition(() => verwijderReactie(r.id, categorieSlug, lijstjeSlug))}
                        className="h-7 w-7 text-muted-foreground hover:text-red-500"
                        title="Verwijderen"
                      >
                        <Trash2 size={12} />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Nog geen reacties. Wees de eerste!</p>
          )}

          {/* Reactie plaatsen */}
          {userId ? (
            <form ref={formRef} action={handleReactie} className="flex gap-2 items-end">
              <Textarea
                name="inhoud"
                required
                maxLength={2000}
                placeholder={`Jouw mening over "${item.naam}"…`}
                rows={2}
                className="text-sm resize-none flex-1"
              />
              <Button type="submit" size="icon" disabled={reactiePending} className="shrink-0 h-9 w-9">
                <Send size={14} />
              </Button>
            </form>
          ) : (
            <p className="text-sm text-muted-foreground">
              <Link href="/auth/login" className="underline">Log in</Link> om een reactie te plaatsen.
            </p>
          )}
        </div>
    </li>
  );
}
