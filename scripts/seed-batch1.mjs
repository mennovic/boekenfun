// Vult boekenfun (schema "boeken") met de eerste 10 lijstjes uit de contentlijst.
// Teksten zijn handgeschreven volgens de vaste schrijfstijl (droog, feitelijk, kort,
// geen je/wij, geen em-dash, geen hypewoorden). Cover-afbeeldingen via Pollinations
// (gratis), bol.com-koppeling per boek via de echte bol.com Catalog API.
// Run met: node scripts/seed-batch1.mjs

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

function maakSlug(tekst) {
  return tekst
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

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

// --- bol.com productzoeker (zelfde logica als lib/bol.ts) ---
let gecachedToken = null;
async function haalBolToken() {
  const clientId = env.BOL_CLIENT_ID;
  const clientSecret = env.BOL_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  if (gecachedToken && gecachedToken.verlooptOp > Date.now()) return gecachedToken.token;

  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const res = await fetch("https://login.bol.com/token?grant_type=client_credentials", {
    method: "POST",
    headers: { Authorization: `Basic ${basicAuth}`, Accept: "application/json" },
  });
  if (!res.ok) {
    console.error("Bol.com token-fout:", res.status, await res.text());
    return null;
  }
  const data = await res.json();
  gecachedToken = { token: data.access_token, verlooptOp: Date.now() + (data.expires_in - 30) * 1000 };
  return gecachedToken.token;
}

async function zoekBolProduct(zoekterm) {
  const token = await haalBolToken();
  if (!token) return null;
  try {
    const url =
      `https://api.bol.com/marketing/catalog/v1/products/search` +
      `?search-term=${encodeURIComponent(zoekterm)}&country-code=NL&page-size=1&include-image=true`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, "Accept-Language": "nl", Accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const product = data.products?.[0];
    if (!product) return null;
    return product.bolProductId ?? null;
  } catch {
    return null;
  }
}

// --- Coverafbeelding via Pollinations ---
const STIJL =
  "technicolor style, vivid saturated colors, rich full-color background, " +
  "bold cinematic lighting, dramatic color grading, retro poster illustration, " +
  "dynamic composition, no white background, no empty space, fully colored edge to edge, " +
  "no text, no real people, no faces, high quality";

async function genereerAfbeelding(lijstjeId, slug, scenePrompt, seed) {
  const prompt = `${scenePrompt}, ${STIJL}`;
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=800&height=450&nologo=true&model=flux&seed=${seed}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(40000) });
  if (!response.ok) throw new Error(`Pollinations gaf status ${response.status}`);
  const buffer = await response.arrayBuffer();
  const bestandsnaam = `lijstjes/${slug}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from("boekenfun-afbeeldingen")
    .upload(bestandsnaam, new Uint8Array(buffer), { contentType: "image/jpeg", upsert: true });
  if (uploadError) throw new Error(`Upload mislukt: ${uploadError.message}`);

  const { data: { publicUrl } } = supabase.storage.from("boekenfun-afbeeldingen").getPublicUrl(bestandsnaam);
  const urlMetVersie = `${publicUrl}?v=${seed}`;
  await supabase.from("lijstjes").update({ afbeelding_url: urlMetVersie }).eq("id", lijstjeId);
  return urlMetVersie;
}

// --- Content: eerste 10 lijstjes ---
// items: [titel, auteur, feit]
const LIJSTJES = [
  {
    titel: "Top 10 Beste Nederlandse Romans Aller Tijden",
    categorieSlug: "fictie",
    omschrijving:
      "Romans van Nederlandse auteurs met een vaste plek in de literatuurgeschiedenis. De lijst beslaat ruim anderhalve eeuw, van 1860 tot nu.",
    scenePrompt: "a stack of old hardcover books on a wooden desk near a window, warm library light, Dutch literary atmosphere",
    items: [
      ["Max Havelaar", "Multatuli", "Geschreven door Multatuli, gepubliceerd in 1860."],
      ["De Aanslag", "Harry Mulisch", "Roman uit 1982. De verfilming won in 1986 een Oscar voor beste niet-Engelstalige film."],
      ["De Ontdekking van de Hemel", "Harry Mulisch", "Roman van Harry Mulisch, verschenen in 1992."],
      ["Turks Fruit", "Jan Wolkers", "Roman uit 1969, in 1973 verfilmd door Paul Verhoeven."],
      ["De Avonden", "Gerard Reve", "Debuutroman van Gerard Reve, gepubliceerd in 1947."],
      ["Bezonken Rood", "Jeroen Brouwers", "Roman uit 1981, bekroond met de Multatuliprijs."],
      ["Het Diner", "Herman Koch", "Roman uit 2009, vertaald in tientallen talen."],
      ["Oeroeg", "Hella Haasse", "Debuutroman van Hella Haasse uit 1948."],
      ["Bint", "Ferdinand Bordewijk", "Roman van Ferdinand Bordewijk uit 1934."],
      ["Publieke Werken", "Thomas Rosenboom", "Roman uit 1999, bekroond met de Libris Literatuur Prijs en de AKO Literatuurprijs."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken die Iedereen Moet Lezen",
    categorieSlug: "fictie",
    omschrijving:
      "Boeken die regelmatig terugkeren op lijsten met wereldliteratuur. De selectie bestrijkt meerdere eeuwen en genres.",
    scenePrompt: "a cozy reading nook with sunlight through a window and an open book on a table, literary still life",
    items: [
      ["1984", "George Orwell", "Roman van George Orwell, gepubliceerd in 1949."],
      ["Het Achterhuis", "Anne Frank", "Dagboek van Anne Frank, voor het eerst uitgegeven in 1947."],
      ["To Kill a Mockingbird", "Harper Lee", "Roman uit 1960, won in 1961 de Pulitzerprijs."],
      ["Pride and Prejudice", "Jane Austen", "Roman van Jane Austen, verschenen in 1813."],
      ["Crime and Punishment", "Fjodor Dostojevski", "Roman van Fjodor Dostojevski, gepubliceerd in 1866."],
      ["One Hundred Years of Solitude", "Gabriel García Márquez", "Roman uit 1967. García Márquez won in 1982 de Nobelprijs voor Literatuur."],
      ["The Great Gatsby", "F. Scott Fitzgerald", "Roman van F. Scott Fitzgerald, verschenen in 1925."],
      ["Brave New World", "Aldous Huxley", "Roman van Aldous Huxley uit 1932."],
      ["Frankenstein", "Mary Shelley", "Roman van Mary Shelley, voor het eerst gepubliceerd in 1818."],
      ["Don Quichot", "Miguel de Cervantes", "Roman van Miguel de Cervantes, in twee delen verschenen in 1605 en 1615."],
    ],
  },
  {
    titel: "Top 10 Beste Klassiekers uit de Wereldliteratuur",
    categorieSlug: "fictie",
    omschrijving:
      "Werken die al generaties worden gelezen en bestudeerd. Meerdere titels op deze lijst zijn eeuwen oud.",
    scenePrompt: "an ancient leather-bound book glowing softly on an old wooden library table, classical atmosphere",
    items: [
      ["De Odyssee", "Homerus", "Episch gedicht toegeschreven aan Homerus, ontstaan rond de achtste eeuw voor Christus."],
      ["Oorlog en Vrede", "Lev Tolstoj", "Roman van Lev Tolstoj, gepubliceerd tussen 1865 en 1869."],
      ["Anna Karenina", "Lev Tolstoj", "Roman van Lev Tolstoj uit 1877."],
      ["Madame Bovary", "Gustave Flaubert", "Roman van Gustave Flaubert, verschenen in 1857."],
      ["Ulysses", "James Joyce", "Roman van James Joyce, gepubliceerd in 1922."],
      ["De Goddelijke Komedie", "Dante Alighieri", "Gedicht van Dante Alighieri, geschreven tussen 1308 en 1320."],
      ["Moby-Dick", "Herman Melville", "Roman van Herman Melville uit 1851."],
      ["Wuthering Heights", "Emily Brontë", "Roman van Emily Brontë, verschenen in 1847."],
      ["De Gebroeders Karamazov", "Fjodor Dostojevski", "Roman van Fjodor Dostojevski, voltooid in 1880."],
      ["Faust", "Johann Wolfgang von Goethe", "Toneelwerk van Johann Wolfgang von Goethe, het eerste deel verscheen in 1808."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Nederlandse Auteurs",
    categorieSlug: "fictie",
    omschrijving:
      "Werk van eigentijdse Nederlandse schrijvers dat een breed publiek bereikte. De boeken op deze lijst verschenen vanaf de jaren tachtig.",
    scenePrompt: "a modern Dutch bookshop interior with warm lighting and neatly arranged book covers, contemporary atmosphere",
    items: [
      ["De Tolk van Java", "Alfred Birney", "Roman uit 2016, bekroond met de Libris Literatuur Prijs."],
      ["Grand Hotel Europa", "Ilja Leonard Pfeijffer", "Roman van Ilja Leonard Pfeijffer, verschenen in 2018."],
      ["De Avond is Ongemak", "Marieke Lucas Rijneveld", "Debuutroman uit 2018. De Engelse vertaling won in 2020 de International Booker Prize."],
      ["Kluizenaars", "Ilja Leonard Pfeijffer", "Roman van Ilja Leonard Pfeijffer uit 2021."],
      ["Bonita Avenue", "Peter Buwalda", "Debuutroman van Peter Buwalda uit 2010."],
      ["Joe Speedboot", "Tommy Wieringa", "Roman van Tommy Wieringa uit 2005."],
      ["Tirza", "Arnon Grunberg", "Roman van Arnon Grunberg, verschenen in 2006."],
      ["Komt een Vrouw bij de Dokter", "Kluun", "Roman van Kluun, verschenen in 2003."],
      ["De Nederlandse Maagd", "Marente de Moor", "Roman uit 2010, bekroond met de AKO Literatuurprijs."],
      ["Wij Zijn Licht", "Gerda Blees", "Roman uit 2020, genomineerd voor de Libris Literatuur Prijs."],
    ],
  },
  {
    titel: "Top 10 Beste Historische Romans",
    categorieSlug: "fictie",
    omschrijving:
      "Romans die zich afspelen in een duidelijk herkenbaar historisch tijdvak, geschreven door zowel Nederlandse als internationale auteurs.",
    scenePrompt: "an old map, quill pen and candle on a wooden desk, historical fiction atmosphere, warm sepia tones",
    items: [
      ["De Naam van de Roos", "Umberto Eco", "Roman uit 1980, speelt zich af in een klooster in de veertiende eeuw."],
      ["Q", "Luther Blissett", "Roman uit 1999 van het Italiaanse schrijverscollectief Luther Blissett, speelt zich af tijdens de Reformatie."],
      ["Girl with a Pearl Earring", "Tracy Chevalier", "Roman uit 1999, geïnspireerd op het schilderij van Johannes Vermeer."],
      ["The Book Thief", "Markus Zusak", "Roman uit 2005, speelt zich af in Duitsland tijdens de Tweede Wereldoorlog."],
      ["All the Light We Cannot See", "Anthony Doerr", "Roman uit 2014, won in 2015 de Pulitzerprijs."],
      ["Wolf Hall", "Hilary Mantel", "Roman uit 2009, won datzelfde jaar de Booker Prize. Speelt zich af aan het hof van Hendrik VIII."],
      ["Memoirs of a Geisha", "Arthur Golden", "Roman uit 1997, speelt zich af in Japan in de twintigste eeuw."],
      ["De Pilaren van de Aarde", "Ken Follett", "Roman uit 1989, speelt zich af in de twaalfde eeuw rond de bouw van een kathedraal."],
      ["Birdsong", "Sebastian Faulks", "Roman uit 1993, speelt zich af tijdens de Eerste Wereldoorlog."],
      ["Oorlogswinter", "Jan Terlouw", "Roman uit 1972, speelt zich af in de laatste maanden van de Tweede Wereldoorlog."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken die Verfilmd Zijn",
    categorieSlug: "fictie",
    omschrijving:
      "Boeken die de basis vormden voor een bekende filmbewerking. Niet elke verfilming volgt het boek op de voet.",
    scenePrompt: "a vintage film projector beam over an open book on a table, cinema meets literature atmosphere",
    items: [
      ["The Lord of the Rings", "J.R.R. Tolkien", "Roman uit 1954-1955, verfilmd door Peter Jackson tussen 2001 en 2003."],
      ["Harry Potter and the Philosopher's Stone", "J.K. Rowling", "Roman uit 1997, verfilmd in 2001."],
      ["The Godfather", "Mario Puzo", "Roman uit 1969, verfilmd in 1972 door Francis Ford Coppola."],
      ["Jaws", "Peter Benchley", "Roman uit 1974, in 1975 verfilmd door Steven Spielberg."],
      ["Forrest Gump", "Winston Groom", "Roman uit 1986, verfilmd in 1994."],
      ["The Shining", "Stephen King", "Roman uit 1977, verfilmd in 1980 door Stanley Kubrick."],
      ["Fight Club", "Chuck Palahniuk", "Roman uit 1996, verfilmd in 1999."],
      ["The Fault in Our Stars", "John Green", "Roman uit 2012, verfilmd in 2014."],
      ["No Country for Old Men", "Cormac McCarthy", "Roman uit 2005, verfilmd in 2007 door Joel en Ethan Coen."],
      ["The Help", "Kathryn Stockett", "Roman uit 2009, verfilmd in 2011."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van de Laatste 10 Jaar",
    categorieSlug: "fictie",
    omschrijving:
      "Romans die de afgelopen tien jaar verschenen en veel aandacht kregen, van literaire prijzen tot internationale verkoopcijfers.",
    scenePrompt: "a neat stack of brand new hardcover books with a coffee cup on a bright modern table",
    items: [
      ["Where the Crawdads Sing", "Delia Owens", "Debuutroman van Delia Owens, verschenen in 2018."],
      ["Normal People", "Sally Rooney", "Roman van Sally Rooney uit 2018."],
      ["The Midnight Library", "Matt Haig", "Roman van Matt Haig uit 2020."],
      ["Demon Copperhead", "Barbara Kingsolver", "Roman uit 2022, won in 2023 de Pulitzerprijs."],
      ["Lessons in Chemistry", "Bonnie Garmus", "Debuutroman van Bonnie Garmus, verschenen in 2022."],
      ["The Seven Husbands of Evelyn Hugo", "Taylor Jenkins Reid", "Roman van Taylor Jenkins Reid uit 2017."],
      ["Circe", "Madeline Miller", "Roman van Madeline Miller uit 2018."],
      ["Klara and the Sun", "Kazuo Ishiguro", "Roman uit 2021. Ishiguro ontving in 2017 de Nobelprijs voor Literatuur."],
      ["Tomorrow, and Tomorrow, and Tomorrow", "Gabrielle Zevin", "Roman van Gabrielle Zevin uit 2022."],
      ["Het Smelt", "Lize Spit", "Debuutroman van Lize Spit uit 2016."],
    ],
  },
  {
    titel: "Top 10 Beste Debuutromans",
    categorieSlug: "fictie",
    omschrijving:
      "Eerste romans van schrijvers die daarna vaak nog veel meer werk publiceerden. Sommige debuten bleven ongeëvenaard populair.",
    scenePrompt: "a single spotlighted book on an otherwise empty shelf, symbolic first-work atmosphere, dramatic lighting",
    items: [
      ["Eragon", "Christopher Paolini", "Debuutroman van Christopher Paolini, in 2002 in eigen beheer uitgegeven."],
      ["Twilight", "Stephenie Meyer", "Debuutroman van Stephenie Meyer, verschenen in 2005."],
      ["Fifty Shades of Grey", "E.L. James", "Debuutroman van E.L. James, verschenen in 2011."],
      ["Sharp Objects", "Gillian Flynn", "Debuutroman van Gillian Flynn, verschenen in 2006."],
      ["The Curious Incident of the Dog in the Night-Time", "Mark Haddon", "Eerste roman voor volwassenen van Mark Haddon, verschenen in 2003."],
      ["Bonita Avenue", "Peter Buwalda", "Debuutroman van Peter Buwalda uit 2010."],
      ["Oeroeg", "Hella Haasse", "Debuutroman van Hella Haasse uit 1948."],
      ["The Kite Runner", "Khaled Hosseini", "Debuutroman van Khaled Hosseini, verschenen in 2003."],
      ["White Teeth", "Zadie Smith", "Debuutroman van Zadie Smith uit 2000."],
      ["The Secret History", "Donna Tartt", "Debuutroman van Donna Tartt, gepubliceerd in 1992."],
    ],
  },
  {
    titel: "Top 10 Beste Thrillers Aller Tijden",
    categorieSlug: "thrillers-spanning",
    omschrijving:
      "Thrillers die genrebepalend waren of nog altijd gelden als hoogtepunt binnen het genre.",
    scenePrompt: "a dark rain-soaked city alley at night with a single streetlight, moody suspenseful noir atmosphere",
    items: [
      ["The Silence of the Lambs", "Thomas Harris", "Roman uit 1988. De verfilming uit 1991 won vijf Oscars, waaronder beste film."],
      ["Gone Girl", "Gillian Flynn", "Roman van Gillian Flynn uit 2012."],
      ["The Girl with the Dragon Tattoo", "Stieg Larsson", "Roman van Stieg Larsson, postuum uitgegeven in 2005."],
      ["The Da Vinci Code", "Dan Brown", "Roman van Dan Brown uit 2003."],
      ["And Then There Were None", "Agatha Christie", "Roman van Agatha Christie uit 1939, een van de bestverkochte boeken ooit."],
      ["The Talented Mr. Ripley", "Patricia Highsmith", "Roman van Patricia Highsmith uit 1955."],
      ["Rebecca", "Daphne du Maurier", "Roman van Daphne du Maurier uit 1938."],
      ["American Psycho", "Bret Easton Ellis", "Roman van Bret Easton Ellis uit 1991."],
      ["The Bourne Identity", "Robert Ludlum", "Roman van Robert Ludlum uit 1980."],
      ["Misery", "Stephen King", "Roman van Stephen King uit 1987."],
    ],
  },
  {
    titel: "Top 10 Beste Nederlandse Thrillers",
    categorieSlug: "thrillers-spanning",
    omschrijving:
      "Spanningsboeken van Nederlandse auteurs, van klassiekers tot bestsellers van de afgelopen decennia.",
    scenePrompt: "a foggy Dutch canal at night with a single lit window reflecting in the water, suspenseful moody atmosphere",
    items: [
      ["Het Gouden Ei", "Tim Krabbé", "Thriller uit 1984, verfilmd als Spoorloos in 1988 en als The Vanishing in 1993."],
      ["De Eetclub", "Saskia Noort", "Thriller van Saskia Noort uit 2004."],
      ["Cel", "Charles den Tex", "Thriller van Charles den Tex, bekroond met de Gouden Strop voor beste Nederlandstalige thriller."],
      ["Blauw Water", "Simone van der Vlugt", "Thriller van Simone van der Vlugt."],
      ["Baantjer", "A.C. Baantjer", "Detectiveserie over rechercheur De Cock, sinds 1995 verwerkt tot een langlopende tv-serie op RTL4."],
      ["Vreemde Streken", "René Appel", "Thriller van René Appel, een van de bekendste Nederlandse misdaadauteurs sinds de jaren tachtig."],
      ["IJskoud", "Esther Verhoef", "Thriller van Esther Verhoef, een van de bestverkochte Nederlandse thrillerschrijvers."],
      ["Gebroken", "Loes den Hollander", "Thriller van Loes den Hollander."],
      ["Vakantiehuis", "Suzanne Vermeer", "Thriller van Suzanne Vermeer."],
      ["De Zesde Mei", "Simone van der Vlugt", "Thriller van Simone van der Vlugt, geïnspireerd op de moord op Pim Fortuyn in 2002."],
    ],
  },
];

async function zorgVoorRedactieGebruiker() {
  const { data: bestaand } = await supabase
    .from("gebruikers")
    .select("id, gebruikersnaam")
    .eq("gebruikersnaam", "Boekenfun")
    .maybeSingle();
  if (bestaand) return bestaand;

  const { data: created, error } = await supabase.auth.admin.createUser({
    email: "redactie@boekenfun.nl",
    password: `${Math.random().toString(36).slice(2)}Aa1!`,
    email_confirm: true,
  });
  if (error) throw new Error(`Aanmaken redactie-account mislukt: ${error.message}`);

  const { data: profiel, error: profielError } = await supabase
    .from("gebruikers")
    .insert({ id: created.user.id, gebruikersnaam: "Boekenfun" })
    .select("id, gebruikersnaam")
    .single();
  if (profielError) throw new Error(`Aanmaken redactieprofiel mislukt: ${profielError.message}`);

  console.log(`✓ Redactieaccount "Boekenfun" aangemaakt (${created.user.id})`);
  return profiel;
}

async function main() {
  const maker = await zorgVoorRedactieGebruiker();

  const { data: categorieen } = await supabase.from("categorieen").select("id, naam, slug");
  const categorieMap = Object.fromEntries(categorieen.map((c) => [c.slug, c]));

  const { data: bestaandeLijstjes } = await supabase.from("lijstjes").select("id, titel, items(id)");
  const bestaandeMap = Object.fromEntries((bestaandeLijstjes ?? []).map((l) => [l.titel, l]));

  for (const lijst of LIJSTJES) {
    console.log(`\n→ ${lijst.titel}`);

    let lijstjeRow;
    const bestaand = bestaandeMap[lijst.titel];

    if (bestaand && bestaand.items.length > 0) {
      console.log(`  ⏭ Al aanwezig met ${bestaand.items.length} items, overgeslagen`);
      continue;
    }

    if (bestaand) {
      lijstjeRow = { id: bestaand.id };
      console.log(`  ↻ Lijstje bestaat al maar heeft 0 items, items aanvullen`);
    } else {
      const categorie = categorieMap[lijst.categorieSlug];
      const slug = maakSlug(lijst.titel);
      const seed = Math.floor(Math.random() * 999999);

      try {
        const { data, error } = await metPoging(() =>
          supabase
            .from("lijstjes")
            .insert({
              titel: lijst.titel,
              omschrijving: lijst.omschrijving,
              categorie_id: categorie.id,
              categorie_slug: categorie.slug,
              maker_id: maker.id,
              slug,
            })
            .select("id, slug")
            .single()
        );
        if (error) {
          console.error(`  ✗ Lijstje aanmaken mislukt: ${error.message}`);
          continue;
        }
        lijstjeRow = data;
      } catch (e) {
        console.error(`  ✗ Lijstje aanmaken mislukt na meerdere pogingen: ${e.message}`);
        continue;
      }

      console.log(`  ✓ Aangemaakt`);

      try {
        await metPoging(() => genereerAfbeelding(lijstjeRow.id, lijstjeRow.slug ?? slug, lijst.scenePrompt, seed));
        console.log(`  ✓ Afbeelding gegenereerd`);
      } catch (e) {
        console.error(`  ✗ Afbeelding mislukt na meerdere pogingen: ${e.message}`);
      }
    }

    let gelukt = 0;
    for (const [naam, auteur, omschrijving] of lijst.items) {
      let bolProductId = null;
      try {
        bolProductId = await metPoging(() => zoekBolProduct(`${naam} ${auteur}`));
      } catch {
        bolProductId = null;
      }

      try {
        const { error: itemError } = await metPoging(() =>
          supabase
            .from("items")
            .insert({ lijstje_id: lijstjeRow.id, naam, omschrijving, bol_product_id: bolProductId })
        );
        if (itemError) {
          console.error(`    ✗ Item "${naam}" mislukt: ${itemError.message}`);
          continue;
        }
        gelukt++;
        console.log(`    ✓ ${naam}${bolProductId ? " (bol.com gekoppeld)" : ""}`);
      } catch (e) {
        console.error(`    ✗ Item "${naam}" mislukt na meerdere pogingen: ${e.message}`);
      }
    }

    console.log(`  ✓ ${gelukt}/${lijst.items.length} items toegevoegd`);
  }

  console.log("\nKlaar! Eerste 10 lijstjes zijn toegevoegd.");
}

main();
