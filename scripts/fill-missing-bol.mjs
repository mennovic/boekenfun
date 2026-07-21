// Vult ontbrekende bol.com-koppelingen aan voor bestaande items (schema "boeken").
// Nodig na de bugfix in lib/bol.ts (data.products -> data.results).
// Run met: node scripts/fill-missing-bol.mjs

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf-8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
  db: { schema: env.NEXT_PUBLIC_SUPABASE_SCHEMA || "public" },
});

async function metPoging(fn, pogingen = 3) {
  for (let i = 0; i < pogingen; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i === pogingen - 1) throw e;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
}

let gecachedToken = null;
async function haalBolToken() {
  if (gecachedToken && gecachedToken.verlooptOp > Date.now()) return gecachedToken.token;
  const basicAuth = Buffer.from(`${env.BOL_CLIENT_ID}:${env.BOL_CLIENT_SECRET}`).toString("base64");
  const res = await fetch("https://login.bol.com/token?grant_type=client_credentials", {
    method: "POST",
    headers: { Authorization: `Basic ${basicAuth}`, Accept: "application/json" },
  });
  if (!res.ok) return null;
  const data = await res.json();
  gecachedToken = { token: data.access_token, verlooptOp: Date.now() + (data.expires_in - 30) * 1000 };
  return gecachedToken.token;
}

async function zoekBolProduct(zoekterm) {
  const token = await haalBolToken();
  if (!token) return null;
  const url =
    `https://api.bol.com/marketing/catalog/v1/products/search` +
    `?search-term=${encodeURIComponent(zoekterm)}&country-code=NL&page-size=1&include-image=true`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, "Accept-Language": "nl", Accept: "application/json" },
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.results?.[0]?.bolProductId ?? null;
}

async function main() {
  const { data: items } = await supabase
    .from("items")
    .select("id, naam, bol_product_id")
    .is("bol_product_id", null);

  console.log(`${items.length} items zonder bol.com-koppeling gevonden.`);

  let gelukt = 0;
  for (const item of items) {
    let bolProductId = null;
    try {
      bolProductId = await metPoging(() => zoekBolProduct(item.naam));
    } catch {
      bolProductId = null;
    }
    if (!bolProductId) {
      console.log(`  ✗ Geen match: ${item.naam}`);
      continue;
    }
    const { error } = await supabase.from("items").update({ bol_product_id: bolProductId }).eq("id", item.id);
    if (error) {
      console.log(`  ✗ Update mislukt voor ${item.naam}: ${error.message}`);
      continue;
    }
    gelukt++;
    console.log(`  ✓ ${item.naam} -> ${bolProductId}`);
  }

  console.log(`\nKlaar. ${gelukt}/${items.length} items gekoppeld.`);
}

main();
