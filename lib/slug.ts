export function maakSlug(tekst: string): string {
  return tekst
    .toLowerCase()
    .normalize("NFD")                   // splits letters met accenten (é → e + ́)
    .replace(/[̀-ͯ]/g, "")    // verwijder de losse accenttekens
    .replace(/[^a-z0-9\s-]/g, "")      // verwijder alles behalve letters, cijfers, spaties, koppeltekens
    .trim()
    .replace(/\s+/g, "-")              // vervang spaties door koppeltekens
    .replace(/-+/g, "-")               // verwijder dubbele koppeltekens
    .slice(0, 80);                     // maximaal 80 tekens
}
