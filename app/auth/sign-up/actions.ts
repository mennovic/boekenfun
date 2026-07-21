"use server";

import { createClient } from "@/lib/supabase/server";
import { verifieerTurnstile } from "@/lib/turnstile";
import { controleerRateLimit, registreerActie } from "@/lib/rate-limit";
import { bevatVerbodenWoord } from "@/lib/woordfilter";
import { redirect } from "next/navigation";

type Resultaat = { fout: string } | null;

const GEBRUIKERSNAAM_PATROON = /^[a-zA-Z0-9_-]{3,30}$/;

export async function registreerGebruiker(
  email: string,
  gebruikersnaam: string,
  wachtwoord: string,
  turnstileToken: string
): Promise<Resultaat> {
  const naam = gebruikersnaam.trim();

  if (!GEBRUIKERSNAAM_PATROON.test(naam)) {
    return { fout: "Gebruikersnaam moet 3–30 tekens zijn (alleen letters, cijfers, - en _)." };
  }

  if (bevatVerbodenWoord(naam)) {
    return { fout: "Deze gebruikersnaam is niet toegestaan." };
  }

  // 1. Controleer Turnstile captcha
  const captchaOk = await verifieerTurnstile(turnstileToken);
  if (!captchaOk) {
    return { fout: "Captcha niet geslaagd. Probeer het opnieuw." };
  }

  // 2. Rate limiting op IP (max 5 registraties per uur per IP)
  const limiet = await controleerRateLimit({
    actie: "registreer",
    userId: null,
    maxPerGebruiker: 999,
    maxPerIP: 5,
    vensterSeconden: 3600,
  });

  if (!limiet.toegestaan) {
    return { fout: limiet.fout };
  }

  const supabase = await createClient();

  // 3. Controleer of de gebruikersnaam al bestaat
  const { data: bestaand } = await supabase
    .from("gebruikers")
    .select("id")
    .eq("gebruikersnaam", naam)
    .maybeSingle();

  if (bestaand) {
    return { fout: "Deze gebruikersnaam is al in gebruik." };
  }

  // 4. Account aanmaken via Supabase Auth — gebruikersnaam gaat mee als metadata
  const { error } = await supabase.auth.signUp({
    email,
    password: wachtwoord,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/auth/confirm`,
      data: { gebruikersnaam: naam },
    },
  });

  if (error) {
    console.error("[registratie] Supabase fout:", error.status, error.message);
    return { fout: "Er is een fout opgetreden. Controleer je gegevens en probeer het opnieuw." };
  }

  // 5. Registreer de actie voor rate limiting
  await registreerActie("registreer", null);

  redirect("/auth/sign-up-success");
}
