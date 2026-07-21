"use client";

import { useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Sparkles, Loader2 } from "lucide-react";
import { genereerLijstjeOmschrijving } from "@/app/lijstjes/actions";

export function TitelOmschrijvingVelden() {
  const [titel, setTitel] = useState("");
  const [omschrijving, setOmschrijving] = useState("");
  const [pending, startTransition] = useTransition();

  function handleGenereer() {
    if (!titel.trim()) return;
    startTransition(async () => {
      const tekst = await genereerLijstjeOmschrijving(titel.trim());
      if (tekst) setOmschrijving(tekst);
    });
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor="titel">
          Titel <span className="text-red-500">*</span>
        </Label>
        <Input
          id="titel"
          name="titel"
          type="text"
          required
          minLength={3}
          maxLength={200}
          placeholder="bijv. 10 beste Nederlandse horrorfilms"
          value={titel}
          onChange={(e) => setTitel(e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="omschrijving">Omschrijving</Label>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleGenereer}
            disabled={pending || !titel.trim()}
            className="h-7 gap-1 text-xs text-muted-foreground"
          >
            {pending ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            Genereer met AI
          </Button>
        </div>
        <Textarea
          id="omschrijving"
          name="omschrijving"
          rows={3}
          maxLength={1000}
          placeholder="Geef een korte uitleg over dit lijstje (optioneel)"
          className="resize-none"
          value={omschrijving}
          onChange={(e) => setOmschrijving(e.target.value)}
        />
      </div>
    </>
  );
}
