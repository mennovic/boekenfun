"use client";

import { useState, useRef, useEffect } from "react";
import { Flag } from "lucide-react";
import { dienMeldingIn } from "@/app/melden/actions";
import { REDENEN } from "@/lib/meld-redenen";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  type: "lijstje" | "item" | "reactie";
  objectId: number;
};

export function MeldKnop({ type, objectId }: Props) {
  const [open, setOpen] = useState(false);
  const [reden, setReden] = useState<string>(REDENEN[0]);
  const [toelichting, setToelichting] = useState("");
  const [status, setStatus] = useState<"idle" | "pending" | "succes" | "fout">("idle");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  async function handleVerstuur() {
    setStatus("pending");
    const result = await dienMeldingIn(type, objectId, reden, toelichting);
    setStatus(result.succes ? "succes" : "fout");
    if (result.succes) setTimeout(() => setOpen(false), 1500);
  }

  return (
    <div ref={ref} className="relative">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen((v) => !v)}
        title="Meld ongepaste inhoud"
        className="h-7 w-7 text-muted-foreground/40 hover:text-red-500 hover:opacity-100 opacity-50 transition-opacity"
      >
        <Flag size={11} />
      </Button>

      {open && (
        <div className="absolute right-0 top-9 z-50 w-72 bg-background border rounded-xl shadow-lg p-4 flex flex-col gap-3">
          <p className="text-sm font-semibold">Inhoud melden</p>

          {status === "succes" ? (
            <p className="text-sm text-green-600">Bedankt voor je melding. We bekijken dit zo snel mogelijk.</p>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-muted-foreground font-medium">Reden</label>
                <select
                  value={reden}
                  onChange={(e) => setReden(e.target.value)}
                  className="border rounded-md px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {REDENEN.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-muted-foreground font-medium">Toelichting (optioneel)</label>
                <Textarea
                  value={toelichting}
                  onChange={(e) => setToelichting(e.target.value)}
                  rows={2}
                  maxLength={500}
                  className="resize-none text-sm"
                />
              </div>

              {status === "fout" && (
                <p className="text-xs text-red-500">Er ging iets mis. Probeer opnieuw.</p>
              )}

              <div className="flex gap-2">
                <Button onClick={handleVerstuur} disabled={status === "pending"} size="sm" className="flex-1">
                  {status === "pending" ? "Versturen…" : "Melding versturen"}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
                  Annuleer
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
