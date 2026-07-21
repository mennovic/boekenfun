export async function genereerSuggesties(
  titel: string,
  categorie: string | null,
  bestaandeNamen: string[]
): Promise<string[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return [];

  const categorieTekst = categorie ? ` (categorie: ${categorie})` : "";
  const bestaandeTekst =
    bestaandeNamen.length > 0
      ? `\nSla deze al bestaande items over: ${bestaandeNamen.join(", ")}.`
      : "";

  const prompt = `Geef 15 bekende en populaire items voor de lijst "${titel}"${categorieTekst}.${bestaandeTekst}
Geef alleen de namen, één per regel, geen nummering, geen uitleg, geen extra tekst.`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { thinkingConfig: { thinkingBudget: 0 } },
        }),
        next: { revalidate: 0 },
      }
    );

    if (!res.ok) {
      const fout = await res.text();
      console.error("Gemini API fout:", res.status, fout);
      return [];
    }

    const data = await res.json();
    const tekst: string = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    return tekst
      .split("\n")
      .map((s: string) => s.replace(/^[-•*\d.)\s]+/, "").trim())
      .filter((s: string) => s.length > 0 && s.length < 200)
      .slice(0, 15);
  } catch {
    return [];
  }
}

export async function genereerOmschrijving(
  onderwerp: string,
  context: string | null
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return "";

  const contextTekst = context ? ` (in de context van: ${context})` : "";
  const prompt = `Schrijf maximaal 3 zinnen feitelijke, droge informatie over "${onderwerp}"${contextTekst}.

Schrijf zoals iemand die het onderwerp gewoon kent en er nuchter over vertelt — geen marketingtaal, geen recensie, geen verkooppraatje.

Vermijd:
- Hypewoorden zoals "uniek", "absoluut", "fascinerend", "onmisbaar", "meesterwerk", "tijdloos", "iconisch", "legendarisch", "magisch", "ongekend"
- Inleidende frases zoals "Het is dan ook niet verwonderlijk dat", "Niet voor niets", "Of je nu... of...", "Laten we eerlijk zijn"
- Retorische vragen
- Uitroeptekens
- Overdrijvingen en superlatieven tenzij het een hard feit is (bv. een titel of record)

Schrijf gewoon concrete, controleerbare feiten: wie/wat het is, wanneer, waarom het relevant is voor deze lijst. Kort en zakelijk, als een encyclopedie-intro, niet als reclame.
Geef alleen de lopende tekst terug, geen aanhalingstekens, geen titel, geen inleidende zin zoals "Hier is...".`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { thinkingConfig: { thinkingBudget: 0 } },
        }),
        next: { revalidate: 0 },
      }
    );

    if (!res.ok) {
      const fout = await res.text();
      console.error("Gemini API fout:", res.status, fout);
      return "";
    }

    const data = await res.json();
    const tekst: string = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    return tekst.trim().replace(/^["']|["']$/g, "");
  } catch {
    return "";
  }
}

export async function genereerItemOmschrijvingAI(
  naam: string,
  lijstContext: string
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return "";

  const prompt = `Schrijf maximaal 2 korte zinnen feitelijke informatie over "${naam}", een item in de lijst "${lijstContext}".

De context is al duidelijk uit de lijst zelf (bijv. de artiest, film-serie of categorie) — herhaal die niet. Begin niet met een zin als "X is een nummer/film van Y" als Y al voor de hand ligt.
Geef gewoon één of twee concrete, specifieke feiten: een jaartal, een record, iets opvallends — niets dat al impliciet is.

Vermijd:
- Hypewoorden zoals "uniek", "absoluut", "fascinerend", "onmisbaar", "meesterwerk", "tijdloos", "iconisch", "legendarisch"
- Een afsluitende samenvattende conclusiezin (bijv. "Dit maakt het tot een van de succesvolste...", "Hiermee behoort het tot...")
- Overbodige inleidende context die de lijst al geeft

Geef alleen de lopende tekst terug, geen aanhalingstekens, geen titel, geen inleidende zin zoals "Hier is...".`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { thinkingConfig: { thinkingBudget: 0 } },
        }),
        next: { revalidate: 0 },
      }
    );

    if (!res.ok) {
      const fout = await res.text();
      console.error("Gemini API fout:", res.status, fout);
      return "";
    }

    const data = await res.json();
    const tekst: string = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    return tekst.trim().replace(/^["']|["']$/g, "");
  } catch {
    return "";
  }
}

export async function genereerAfbeeldingPrompt(
  titel: string,
  categorie: string | null,
  omschrijving: string | null
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return "";

  const categorieTekst = categorie ? `\nCategorie: ${categorie}` : "";
  const omschrijvingTekst = omschrijving ? `\nOmschrijving: ${omschrijving}` : "";

  const prompt = `Een lijst heet "${titel}".${categorieTekst}${omschrijvingTekst}

Beschrijf in het Engels, in maximaal 20 woorden, een concrete visuele scène die duidelijk het onderwerp van deze lijst toont.
Focus op wat er letterlijk te zien moet zijn (bijv. bij "beste schaatsers" beschrijf je een schaatser in actie op het ijs, niet het woord "best" of een cijfer).
Geen tekst, geen cijfers, geen woorden als "top" of "best", geen merknamen, geen bekende personen.
Geef alleen de scènebeschrijving terug, geen aanhalingstekens, geen uitleg.`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { thinkingConfig: { thinkingBudget: 0 } },
        }),
        next: { revalidate: 0 },
      }
    );

    if (!res.ok) {
      const fout = await res.text();
      console.error("Gemini API fout:", res.status, fout);
      return "";
    }

    const data = await res.json();
    const tekst: string = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    return tekst.trim().replace(/^["']|["']$/g, "");
  } catch {
    return "";
  }
}
