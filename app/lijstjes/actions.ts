"use server";

import { createClient } from "@/lib/supabase/server";
import { maakSlug } from "@/lib/slug";
import { controleerRateLimit, registreerActie } from "@/lib/rate-limit";
import { bevatVerbodenWoord } from "@/lib/woordfilter";
import { genereerAfbeelding } from "@/lib/afbeelding";
import { genereerOmschrijving } from "@/lib/suggesties";
import { controleerAdmin } from "@/lib/admin";
import { kenPuntenToe, PUNTEN } from "@/lib/punten";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export async function genereerLijstjeOmschrijving(titel: string): Promise<string> {
  return genereerOmschrijving(titel, null);
}

export async function bewerkLijstjeOmschrijving(
  lijstjeId: number,
  categorieSlug: string,
  lijstjeSlug: string,
  omschrijving: string
): Promise<{ fout: string } | void> {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  if (!authData?.claims) return { fout: "Niet ingelogd." };

  const tekst = omschrijving.trim() || null;

  if (bevatVerbodenWoord(tekst)) {
    return { fout: "De tekst bevat ongepaste woorden. Pas je omschrijving aan." };
  }

  const { data: lijstje } = await supabase
    .from("lijstjes")
    .select("maker_id")
    .eq("id", lijstjeId)
    .single();

  const isAdmin = await controleerAdmin();
  if (lijstje?.maker_id !== authData.claims.sub && !isAdmin) return { fout: "Geen toegang." };

  const { error } = await supabase
    .from("lijstjes")
    .update({ omschrijving: tekst })
    .eq("id", lijstjeId);

  if (error) return { fout: "Er ging iets mis bij het opslaan." };

  revalidatePath(`/${categorieSlug}/${lijstjeSlug}`);
}

export async function maakLijstje(formData: FormData): Promise<{ fout: string } | void> {
  const supabase = await createClient();

  const { data: authData } = await supabase.auth.getClaims();
  if (!authData?.claims) redirect("/auth/login");

  const userId = authData.claims.sub;

  const limiet = await controleerRateLimit({
    actie: "lijstje_aanmaken",
    userId,
    maxPerGebruiker: 30,
    maxPerIP: 60,
    vensterSeconden: 86400,
  });

  if (!limiet.toegestaan) return { fout: limiet.fout };

  const titel = (formData.get("titel") as string).trim();
  const omschrijving = (formData.get("omschrijving") as string | null)?.trim() || null;
  const categorieId = formData.get("categorie_id") ? Number(formData.get("categorie_id")) : null;
  const afbeeldingStijl = (formData.get("afbeelding_stijl") as string | null) || null;

  if (bevatVerbodenWoord(titel, omschrijving)) {
    return { fout: "De tekst bevat ongepaste woorden. Pas je titel of omschrijving aan." };
  }

  let categorieSlug = "overig";
  let categorieNaam: string | null = null;
  if (categorieId) {
    const { data: cat } = await supabase
      .from("categorieen")
      .select("slug, naam")
      .eq("id", categorieId)
      .single();
    if (cat?.slug) categorieSlug = cat.slug;
    categorieNaam = cat?.naam ?? null;
  }

  let slug = maakSlug(titel);
  const { data: bestaand } = await supabase
    .from("lijstjes")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (bestaand) slug = `${slug}-${Math.floor(Math.random() * 9000) + 1000}`;

  const { data, error } = await supabase
    .from("lijstjes")
    .insert({
      titel,
      omschrijving,
      categorie_id: categorieId,
      categorie_slug: categorieSlug,
      maker_id: userId,
      slug,
    })
    .select("id, slug, categorie_slug")
    .single();

  if (error) return { fout: "Er ging iets mis bij het aanmaken van het lijstje. Probeer het opnieuw." };

  await registreerActie("lijstje_aanmaken", userId);
  await kenPuntenToe(supabase, userId, PUNTEN.LIJSTJE_AANGEMAAKT);

  // Afbeelding genereren op de achtergrond — mislukt het, dan gewoon geen afbeelding
  await genereerAfbeelding(data.id, data.slug, titel, categorieNaam, supabase, undefined, omschrijving, afbeeldingStijl);

  redirect(`/${data.categorie_slug}/${data.slug}`);
}
