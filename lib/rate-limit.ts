import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import crypto from "crypto";

function hashIP(ip: string): string {
  // Hash het IP-adres zodat rauwe adressen nergens opgeslagen worden
  const zout = process.env.RATE_LIMIT_ZOUT ?? "boekenfun";
  return crypto.createHash("sha256").update(ip + zout).digest("hex").slice(0, 32);
}

async function getIP(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  return forwarded ? forwarded.split(",")[0].trim() : "onbekend";
}

type RateLimitConfig = {
  actie: string;
  userId: string | null;
  maxPerGebruiker: number;
  maxPerIP: number;
  vensterSeconden: number;
};

type RateLimitResultaat =
  | { toegestaan: true }
  | { toegestaan: false; fout: string };

export async function controleerRateLimit(
  config: RateLimitConfig
): Promise<RateLimitResultaat> {
  const { actie, userId, maxPerGebruiker, maxPerIP, vensterSeconden } = config;
  const supabase = await createClient();
  const ip = await getIP();
  const ipHash = hashIP(ip);

  // Controleer IP-limiet
  const { data: ipOk } = await supabase.rpc("rate_limit_check", {
    p_sleutel: `ip:${ipHash}`,
    p_actie: actie,
    p_max_acties: maxPerIP,
    p_venster_seconden: vensterSeconden,
  });

  if (!ipOk) {
    return {
      toegestaan: false,
      fout: "Te veel pogingen. Probeer het later opnieuw.",
    };
  }

  // Controleer gebruikerlimiet
  if (userId) {
    const { data: userOk } = await supabase.rpc("rate_limit_check", {
      p_sleutel: `user:${userId}`,
      p_actie: actie,
      p_max_acties: maxPerGebruiker,
      p_venster_seconden: vensterSeconden,
    });

    if (!userOk) {
      return {
        toegestaan: false,
        fout: "Je hebt de limiet bereikt voor vandaag. Probeer het later opnieuw.",
      };
    }
  }

  return { toegestaan: true };
}

export async function registreerActie(
  actie: string,
  userId: string | null
): Promise<void> {
  const supabase = await createClient();
  const ip = await getIP();
  const ipHash = hashIP(ip);

  await supabase.rpc("rate_limit_record", {
    p_sleutel: `ip:${ipHash}`,
    p_actie: actie,
  });

  if (userId) {
    await supabase.rpc("rate_limit_record", {
      p_sleutel: `user:${userId}`,
      p_actie: actie,
    });
  }
}
