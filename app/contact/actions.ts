"use server";

import { createClient } from "@/lib/supabase/server";
import { controleerRateLimit, registreerActie } from "@/lib/rate-limit";
import { bevatVerbodenWoord } from "@/lib/woordfilter";

export async function verstuurContactbericht(
  formData: FormData
): Promise<{ succes: boolean; fout?: string }> {
  const naam = (formData.get("naam") as string | null)?.trim() || null;
  const email = (formData.get("email") as string | null)?.trim() || "";
  const bericht = (formData.get("bericht") as string | null)?.trim() || "";

  if (!email || !email.includes("@")) return { succes: false, fout: "Vul een geldig e-mailadres in." };
  if (!bericht) return { succes: false, fout: "Vul een bericht in." };
  if (bericht.length > 3000) return { succes: false, fout: "Bericht is te lang (max. 3000 tekens)." };
  if (bevatVerbodenWoord(naam, bericht)) return { succes: false, fout: "Bericht bevat ongepaste inhoud." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub ?? null;

  const limiet = await controleerRateLimit({
    actie: "contact",
    userId,
    maxPerGebruiker: 5,
    maxPerIP: 5,
    vensterSeconden: 3600,
  });
  if (!limiet.toegestaan) return { succes: false, fout: limiet.fout };

  const { error } = await supabase.from("contactberichten").insert({ naam, email, bericht });
  if (error) return { succes: false, fout: "Versturen mislukt. Probeer het later opnieuw." };

  await registreerActie("contact", userId);
  return { succes: true };
}
