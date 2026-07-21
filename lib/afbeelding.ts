import type { SupabaseClient } from "@supabase/supabase-js";
import { genereerAfbeeldingPrompt } from "@/lib/suggesties";
import { getStijlPrompt, STANDAARD_STIJL_ID } from "@/lib/afbeelding-stijlen";

function maakFallbackPrompt(titel: string, categorie: string | null | undefined, stijlPrompt: string): string {
  const schoneTitel = titel
    .replace(/\btop\s*\d*\b/gi, "")
    .replace(/\bbeste\b/gi, "")
    .replace(/\blijst(je)?\b/gi, "")
    .trim();
  const context = [schoneTitel || titel, categorie].filter(Boolean).join(", ");
  return `${context}, ${stijlPrompt}`;
}

export async function genereerAfbeelding(
  lijstjeId: number,
  slug: string,
  titel: string,
  categorie: string | null,
  supabase: SupabaseClient<any, any, any>,
  seed?: number,
  omschrijving?: string | null,
  stijlId?: string | null
): Promise<string | null> {
  const s = seed ?? lijstjeId;
  const stijlPrompt = getStijlPrompt(stijlId ?? STANDAARD_STIJL_ID);

  const scene = await genereerAfbeeldingPrompt(titel, categorie, omschrijving ?? null);
  const prompt = scene ? `${scene}, ${stijlPrompt}` : maakFallbackPrompt(titel, categorie, stijlPrompt);

  const pollinationsUrl =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}` +
    `?width=800&height=450&nologo=true&model=flux&seed=${s}`;

  try {
    const response = await fetch(pollinationsUrl, {
      signal: AbortSignal.timeout(40000),
    });

    if (!response.ok) return null;

    const buffer = await response.arrayBuffer();

    // SEO-vriendelijke bestandsnaam op basis van de slug
    const bestandsnaam = `lijstjes/${slug}.jpg`;

    const { error: uploadError } = await supabase.storage
      .from("boekenfun-afbeeldingen")
      .upload(bestandsnaam, new Uint8Array(buffer), {
        contentType: "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      console.error("[afbeelding] Upload mislukt:", uploadError.message);
      return null;
    }

    const { data: { publicUrl } } = supabase.storage
      .from("boekenfun-afbeeldingen")
      .getPublicUrl(bestandsnaam);

    // Versienummer zodat de browser de nieuwe afbeelding ophaalt
    const urlMetVersie = `${publicUrl}?v=${s}`;

    const { error: updateError } = await supabase
      .from("lijstjes")
      .update({ afbeelding_url: urlMetVersie })
      .eq("id", lijstjeId);

    if (updateError) console.error("[afbeelding] DB update mislukt:", updateError.message);

    return urlMetVersie;
  } catch (e) {
    console.error("[afbeelding] Fout:", e);
    return null;
  }
}
