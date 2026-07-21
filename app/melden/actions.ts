"use server";

import { createClient } from "@/lib/supabase/server";
import { REDENEN, type Reden } from "@/lib/meld-redenen";

export async function dienMeldingIn(
  type: "lijstje" | "item" | "reactie",
  objectId: number,
  reden: string,
  toelichting?: string
): Promise<{ succes: boolean; fout?: string }> {
  if (!REDENEN.includes(reden as Reden)) {
    return { succes: false, fout: "Ongeldige reden." };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();

  const { error } = await supabase.from("meldingen").insert({
    type,
    object_id: objectId,
    melder_id: auth?.claims?.sub ?? null,
    reden,
    toelichting: toelichting?.trim() || null,
  });

  if (error) return { succes: false, fout: "Melding kon niet worden verstuurd." };
  return { succes: true };
}
