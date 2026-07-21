"use client";

import { useRef, useState, useTransition } from "react";
import { uploadAfbeelding } from "@/app/[categorie]/[slug]/actions";
import { Button } from "@/components/ui/button";
import { Upload, Loader2 } from "lucide-react";

type Props = {
  lijstjeId: number;
  lijstjeSlug: string;
  categorieSlug: string;
};

export function AfbeeldingUploadKnop({ lijstjeId, lijstjeSlug, categorieSlug }: Props) {
  const [pending, startTransition] = useTransition();
  const [fout, setFout] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const bestand = e.target.files?.[0];
    if (!bestand) return;
    setFout(null);

    const fd = new FormData();
    fd.append("afbeelding", bestand);

    startTransition(async () => {
      const resultaat = await uploadAfbeelding(lijstjeId, lijstjeSlug, categorieSlug, fd);
      if (resultaat?.fout) setFout(resultaat.fout);
      if (inputRef.current) inputRef.current.value = "";
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleChange}
        className="hidden"
        id={`upload-${lijstjeId}`}
      />
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() => inputRef.current?.click()}
        className="gap-2"
      >
        {pending ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
        {pending ? "Uploaden…" : "Eigen afbeelding uploaden"}
      </Button>
      {fout && <p className="text-xs text-red-500">{fout}</p>}
    </div>
  );
}
