"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { controleerRateLimit, registreerActie } from "@/lib/rate-limit";
import { bevatVerbodenWoord } from "@/lib/woordfilter";
import { genereerAfbeelding } from "@/lib/afbeelding";
import { extractBolProductId, zoekBolProduct, type BolResultaat } from "@/lib/bol";
import { genereerSuggesties, genereerItemOmschrijvingAI } from "@/lib/suggesties";
import { kenPuntenToe, PUNTEN } from "@/lib/punten";
import { controleerAdmin } from "@/lib/admin";
import { zorgVoorGebruikersProfiel } from "@/lib/gastprofiel";

export async function genereerItemOmschrijving(
  naam: string,
  lijstjeTitel: string
): Promise<string> {
  return genereerItemOmschrijvingAI(naam, lijstjeTitel);
}

export async function haalSuggesties(
  titel: string,
  categorieNaam: string | null,
  bestaandeNamen: string[]
): Promise<string[]> {
  return genereerSuggesties(titel, categorieNaam, bestaandeNamen);
}

export async function zoekBol(zoekterm: string): Promise<BolResultaat | null> {
  const isAdmin = await controleerAdmin();
  if (!isAdmin) return null;
  return zoekBolProduct(zoekterm);
}

export async function voegItemToe(
  lijstjeId: number,
  categorieSlug: string,
  lijstjeSlug: string,
  formData: FormData
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) throw new Error("Niet ingelogd");

  const userId = auth.claims.sub;

  const limiet = await controleerRateLimit({
    actie: "item_toevoegen",
    userId,
    maxPerGebruiker: 150,
    maxPerIP: 80,
    vensterSeconden: 86400,
  });
  if (!limiet.toegestaan) throw new Error(limiet.fout);

  const naam = (formData.get("naam") as string).trim();
  const omschrijving = (formData.get("omschrijving") as string | null)?.trim() || null;

  // Bol.com: handmatige link mag alleen door de beheerder, ongeacht wat de client meestuurt
  const isAdmin = await controleerAdmin();
  const bolRaw = isAdmin ? (formData.get("bol_product_id") as string | null)?.trim() || null : null;
  let bolProductId = bolRaw ? extractBolProductId(bolRaw) : null;

  // Elk item op Boekenfun is een boek, dus altijd automatisch koppelen als er geen handmatige link is
  if (!bolProductId) {
    const gevonden = await zoekBolProduct(naam);
    if (gevonden) bolProductId = gevonden.id;
  }

  if (bevatVerbodenWoord(naam, omschrijving)) {
    throw new Error("De ingevoerde tekst bevat ongepaste woorden.");
  }

  const { error } = await supabase.from("items").insert({
    lijstje_id: lijstjeId,
    naam,
    omschrijving,
    bol_product_id: bolProductId,
  });

  if (error) throw new Error(error.message);

  await registreerActie("item_toevoegen", userId);
  revalidatePath(`/${categorieSlug}/${lijstjeSlug}`);
}

export async function stem(
  itemId: number,
  richting: 1 | -1,
  huidigeStemId: number | null,
  huidigeStemRichting: number | null,
  categorieSlug: string,
  lijstjeSlug: string
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  let userId = auth?.claims?.sub ?? null;

  if (!userId) {
    // Een bestaande stem wijzigen/verwijderen vereist per definitie al een
    // sessie (anders zou er geen huidigeStemId zijn). Alleen bij een
    // eerste, nieuwe stem geven we een verse bezoeker stilzwijgend een
    // anonieme sessie, zodat stemmen geen account vereist.
    if (huidigeStemId !== null) throw new Error("Niet ingelogd");
    const { data: anon, error: anonError } = await supabase.auth.signInAnonymously();
    if (anonError || !anon?.user) throw new Error("Kon geen sessie starten. Probeer het opnieuw.");
    userId = anon.user.id;
  }

  if (huidigeStemId === null) {
    const limiet = await controleerRateLimit({
      actie: "stem",
      userId,
      maxPerGebruiker: 60,
      maxPerIP: 30,
      vensterSeconden: 3600,
    });
    if (!limiet.toegestaan) throw new Error(limiet.fout);
  }

  if (huidigeStemId !== null) {
    if (huidigeStemRichting === richting) {
      await supabase.from("stemmen").delete().eq("id", huidigeStemId);
    } else {
      await supabase.from("stemmen").update({ richting }).eq("id", huidigeStemId);
    }
  } else {
    await zorgVoorGebruikersProfiel(supabase, userId);

    await supabase.from("stemmen").insert({
      item_id: itemId,
      gebruiker_id: userId,
      richting,
    });

    await registreerActie("stem", userId);
    await kenPuntenToe(supabase, userId, PUNTEN.STEM_UITGEBRACHT);
  }

  revalidatePath(`/${categorieSlug}/${lijstjeSlug}`);
}

export async function verwijderItem(
  itemId: number,
  categorieSlug: string,
  lijstjeSlug: string
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) throw new Error("Niet ingelogd");

  // Controleer dat de gebruiker de maker van het lijstje is
  const { data: item } = await supabase
    .from("items")
    .select("lijstje_id, lijstjes(maker_id)")
    .eq("id", itemId)
    .single();

  const maker = (item?.lijstjes as any)?.maker_id;
  if (maker !== auth.claims.sub) throw new Error("Geen toegang");

  await supabase.from("items").delete().eq("id", itemId);
  revalidatePath(`/${categorieSlug}/${lijstjeSlug}`);
}

export async function bewerkItem(
  itemId: number,
  categorieSlug: string,
  lijstjeSlug: string,
  formData: FormData
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) throw new Error("Niet ingelogd");

  const naam = (formData.get("naam") as string).trim();
  const omschrijving = (formData.get("omschrijving") as string | null)?.trim() || null;

  const update: Record<string, unknown> = { naam, omschrijving };

  // Bol.com-koppeling: alleen de beheerder mag dit wijzigen
  const isAdmin = await controleerAdmin();
  if (isAdmin) {
    const bolRaw = (formData.get("bol_product_id") as string | null)?.trim() || null;
    update.bol_product_id = bolRaw ? (extractBolProductId(bolRaw) ?? null) : null;
  }

  const { error } = await supabase
    .from("items")
    .update(update)
    .eq("id", itemId);

  if (error) throw new Error(error.message);
  revalidatePath(`/${categorieSlug}/${lijstjeSlug}`);
}

export async function voegReactieToe(
  itemId: number,
  categorieSlug: string,
  lijstjeSlug: string,
  formData: FormData
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) throw new Error("Niet ingelogd");

  const userId = auth.claims.sub;

  const limiet = await controleerRateLimit({
    actie: "reactie_plaatsen",
    userId,
    maxPerGebruiker: 30,
    maxPerIP: 15,
    vensterSeconden: 86400,
  });
  if (!limiet.toegestaan) throw new Error(limiet.fout);

  const inhoud = (formData.get("inhoud") as string).trim();
  if (!inhoud) throw new Error("Reactie is leeg");

  if (bevatVerbodenWoord(inhoud)) throw new Error("De tekst bevat ongepaste woorden.");

  const { error } = await supabase.from("reacties").insert({
    item_id: itemId,
    gebruiker_id: userId,
    inhoud,
  });

  if (error) throw new Error(error.message);
  await kenPuntenToe(supabase, userId, PUNTEN.REACTIE_GEPLAATST);
  revalidatePath(`/${categorieSlug}/${lijstjeSlug}`);
}

export async function verwijderReactie(
  reactieId: number,
  categorieSlug: string,
  lijstjeSlug: string
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) throw new Error("Niet ingelogd");

  const { data: reactie } = await supabase
    .from("reacties")
    .select("gebruiker_id, items(lijstjes(maker_id))")
    .eq("id", reactieId)
    .single();

  const lijstjeMakerId = (reactie?.items as any)?.lijstjes?.maker_id;
  const isAdmin = await controleerAdmin();
  const magVerwijderen =
    reactie?.gebruiker_id === auth.claims.sub || lijstjeMakerId === auth.claims.sub || isAdmin;

  if (!magVerwijderen) throw new Error("Geen toegang");

  await supabase.from("reacties").delete().eq("id", reactieId);
  revalidatePath(`/${categorieSlug}/${lijstjeSlug}`);
}

export async function bewerkReactie(
  reactieId: number,
  categorieSlug: string,
  lijstjeSlug: string,
  inhoud: string
): Promise<{ fout: string } | void> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return { fout: "Niet ingelogd." };

  const isAdmin = await controleerAdmin();
  if (!isAdmin) return { fout: "Geen toegang." };

  const tekst = inhoud.trim();
  if (!tekst) return { fout: "Reactie mag niet leeg zijn." };
  if (bevatVerbodenWoord(tekst)) return { fout: "De tekst bevat ongepaste woorden." };

  const { error } = await supabase.from("reacties").update({ inhoud: tekst }).eq("id", reactieId);
  if (error) return { fout: "Er ging iets mis bij het opslaan." };

  revalidatePath(`/${categorieSlug}/${lijstjeSlug}`);
}

export async function herGenereerAfbeelding(
  lijstjeId: number,
  titel: string,
  categorieNaam: string | null,
  categorieSlug: string,
  lijstjeSlug: string
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) throw new Error("Niet ingelogd");

  const { data: lijstje } = await supabase
    .from("lijstjes")
    .select("maker_id, omschrijving")
    .eq("id", lijstjeId)
    .single();

  const isAdmin = await controleerAdmin();
  if (lijstje?.maker_id !== auth.claims.sub && !isAdmin) throw new Error("Geen toegang");

  const willekeurigeSeed = Math.floor(Math.random() * 999999);
  await genereerAfbeelding(lijstjeId, lijstjeSlug, titel, categorieNaam, supabase, willekeurigeSeed, lijstje?.omschrijving ?? null);

  revalidatePath(`/${categorieSlug}/${lijstjeSlug}`);
}

export async function uploadAfbeelding(
  lijstjeId: number,
  lijstjeSlug: string,
  categorieSlug: string,
  formData: FormData
): Promise<{ fout: string } | void> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return { fout: "Niet ingelogd." };

  const isAdmin = await controleerAdmin();
  if (!isAdmin) return { fout: "Alleen de beheerder mag een eigen afbeelding uploaden." };

  const bestand = formData.get("afbeelding") as File | null;
  if (!bestand || bestand.size === 0) return { fout: "Geen bestand geselecteerd." };
  if (!bestand.type.startsWith("image/")) return { fout: "Alleen afbeeldingen zijn toegestaan." };
  if (bestand.size > 5 * 1024 * 1024) return { fout: "Bestand is te groot (max 5 MB)." };

  const buffer = await bestand.arrayBuffer();
  const bestandsnaam = `lijstjes/${lijstjeSlug}.jpg`;
  const seed = Math.floor(Math.random() * 999999);

  const { error: uploadError } = await supabase.storage
    .from("boekenfun-afbeeldingen")
    .upload(bestandsnaam, new Uint8Array(buffer), { contentType: "image/jpeg", upsert: true });

  if (uploadError) return { fout: `Upload mislukt: ${uploadError.message}` };

  const { data: { publicUrl } } = supabase.storage.from("boekenfun-afbeeldingen").getPublicUrl(bestandsnaam);
  const urlMetVersie = `${publicUrl}?v=${seed}`;

  const { error } = await supabase
    .from("lijstjes")
    .update({ afbeelding_url: urlMetVersie })
    .eq("id", lijstjeId);

  if (error) return { fout: "Opslaan in database mislukt." };

  revalidatePath(`/${categorieSlug}/${lijstjeSlug}`);
}
