import type { SupabaseClient } from "@supabase/supabase-js";
import crypto from "crypto";

// Zorgt dat een ingelogde (of anonieme) gebruiker een gebruikers-profiel
// heeft. Nodig omdat stemmen een profiel vereist, en anonieme bezoekers
// (supabase.auth.signInAnonymously()) nooit de profiel-instellen-stap
// doorlopen.
export async function zorgVoorGebruikersProfiel(
  supabase: SupabaseClient<any, any, any>,
  userId: string
): Promise<void> {
  const { data: bestaand } = await supabase
    .from("gebruikers")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (bestaand) return;

  for (let poging = 0; poging < 3; poging++) {
    const gebruikersnaam = `gast-${crypto.randomBytes(3).toString("hex")}`;
    const { error } = await supabase.from("gebruikers").insert({ id: userId, gebruikersnaam });
    if (!error) return;
    if (error.code !== "23505") throw new Error(error.message); // 23505 = unique_violation, opnieuw proberen
  }
  throw new Error("Kon geen gastprofiel aanmaken.");
}
