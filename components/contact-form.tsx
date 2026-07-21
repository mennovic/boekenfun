"use client";

import { useState, useRef, useTransition } from "react";
import { verstuurContactbericht } from "@/app/contact/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function ContactForm() {
  const [status, setStatus] = useState<"idle" | "succes" | "fout">("idle");
  const [fout, setFout] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  function handleSubmit(formData: FormData) {
    setFout(null);
    startTransition(async () => {
      const resultaat = await verstuurContactbericht(formData);
      if (resultaat.succes) {
        setStatus("succes");
        formRef.current?.reset();
      } else {
        setStatus("fout");
        setFout(resultaat.fout ?? "Er ging iets mis.");
      }
    });
  }

  if (status === "succes") {
    return (
      <div className="border border-primary/40 bg-primary/10 px-4 py-3 text-sm">
        Bedankt! Je bericht is verstuurd — we reageren zo snel mogelijk.
      </div>
    );
  }

  return (
    <form ref={formRef} action={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="naam">Naam (optioneel)</Label>
        <Input id="naam" name="naam" type="text" maxLength={100} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">E-mailadres</Label>
        <Input id="email" name="email" type="email" required maxLength={200} placeholder="jij@voorbeeld.nl" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="bericht">Bericht</Label>
        <Textarea id="bericht" name="bericht" required maxLength={3000} rows={5} className="resize-none" />
      </div>

      {fout && <p className="text-sm text-red-500">{fout}</p>}

      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Versturen…" : "Versturen"}
      </Button>
    </form>
  );
}
