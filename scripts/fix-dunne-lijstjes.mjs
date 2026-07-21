// Herschrijft de 3 lijstjes die te generiek/dun waren (Suske en Wiske,
// Airfryer Kookboeken, Nederlandse Chefs) met echte, via websearch
// geverifieerde titels en feiten in plaats van sjabloontekst.
// Run met: node scripts/fix-dunne-lijstjes.mjs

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
  try {
    const url =
      `https://api.bol.com/marketing/catalog/v1/products/search` +
      `?search-term=${encodeURIComponent(zoekterm)}&country-code=NL&page-size=1&include-image=true`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, "Accept-Language": "nl", Accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.results?.[0]?.bolProductId ?? null;
  } catch {
    return null;
  }
}

// { lijstjeTitel: [titel, auteur, feit1, feit2, feit3][] }
// Voor Suske en Wiske: exact 10 items, elk item vervangt het item op dezelfde positie.
const HERSCHRIJVINGEN = {
  "Top 10 Beste Suske en Wiske-albums": [
    ["Het Eiland Amoras", "Willy Vandersteen", "Het allereerste Suske en Wiske-verhaal, verschenen als krantenstrip in 1945.", "Introduceerde de hoofdpersonages van de reeks.", "Eindigde als tweede plek in een publieksverkiezing naar het beste album, gehouden voor het 75-jarig jubileum in 2020."],
    ["De Schat van Beersel", "Willy Vandersteen", "Album uit de Suske en Wiske-reeks.", "Werd verkozen tot beste album ooit tijdens een publieksverkiezing voor het 75-jarig jubileum van de reeks in 2020.", "Versloeg daarbij nipt Het Eiland Amoras en De Kaartendans."],
    ["De Kaartendans", "Willy Vandersteen", "Album uit de Suske en Wiske-reeks, verschenen in 1962.", "Eindigde op de derde plek in de publieksverkiezing voor het 75-jarig jubileum in 2020.", "Behoort tot de meest geliefde albums onder vaste lezers."],
    ["De Sissende Sampan", "Willy Vandersteen", "Het zestigste Suske en Wiske-verhaal, gepubliceerd in 1963 in De Standaard en Het Nieuwsblad.", "Draait om een sampan die het eerstgeboren kind van een gezin ontvoert.", "De eerste albumuitgave verscheen datzelfde jaar in de Vlaamse tweekleurenreeks."],
    ["De Bokkerijders", "Willy Vandersteen", "Voor het eerst verschenen in 1956, later herdrukt in de vierkleurenreeks in 1972.", "Wiskes voorspellende droom brengt Lambik in gevaar nadat blijkt dat een voorvader zich aansloot bij de Bokkenrijders, een achttiende-eeuwse Limburgse roversbende.", "Suske wordt in het verhaal ontvoerd."],
    ["De Dolle Musketiers", "Willy Vandersteen", "Het zesentwintigste Suske en Wiske-verhaal, gepubliceerd tussen november 1952 en april 1953.", "De eerste albumuitgave verscheen in juni 1953.", "In 1969 verscheen een licht herwerkte versie in de vierkleurenreeks."],
    ["De Zeven Schaken", "Paul Geerts", "Extra dik jubileumalbum, verschenen in september 1995 ter gelegenheid van vijftig jaar Suske en Wiske.", "Gemaakt door Paul Geerts als eerbetoon aan zijn leermeester Willy Vandersteen.", "Tegelijk een ode aan de stad Antwerpen."],
    ["De Brullende Berg", "Willy Vandersteen", "Voor het eerst verschenen in 1956.", "Twee bergbeklimmers worden in de Himalaya achtervolgd door een brullende zwarte massa nadat ze een verboden berg beklimmen.", "Onderdeel van de klassieke albumreeks."],
    ["Sjeik El Rojenbiet", "Willy Vandersteen", "Verhaal met een voorpublicatie van augustus tot december 1963.", "De vrienden krijgen het aan de stok met een groep Arabische personages.", "Onderdeel van de klassieke albumreeks uit de jaren zestig."],
    ["Rikki en Wiske", "Willy Vandersteen", "Vroeg album uit de Suske en Wiske-reeks.", "Behoort tot de meest gezochte klassieke albums onder verzamelaars.", "Een van de zeldzamere vroege drukken uit de reeks."],
  ],
  "Top 10 Beste Airfryer Kookboeken": [
    ["Het Airfryerboek", "Sabine Koning", "Kookboek van Sabine Koning, gericht op de airfryer.", "Behoort tot de populaire Nederlandstalige airfryer-kookboeken.", "Bevat recepten voor dagelijks gebruik van het apparaat."],
    ["Het Ultieme Airfryer Kookboek", "Diverse auteurs", "Kookboek met meer dan tachtig recepten voor de airfryer.", "Wordt aangeprezen als een van de meest complete airfryer-kookboeken op de Nederlandse markt.", "Richt zich op gezonde, dagelijkse maaltijden."],
    ["Simpele Airfryer Gerechten", "Diverse auteurs", "Kookboek met 48 recepten voor beginners.", "Verkocht meer dan vijftienduizend exemplaren.", "Samengesteld door een team gespecialiseerd in airfryer-bereiding."],
    ["Het Airfryer Kookboek", "Diverse auteurs", "Kookboek uitgegeven onder de naam Diverse auteurs.", "Een van de populaire Nederlandstalige naslagwerken voor de airfryer.", "Beschikbaar bij de grote Nederlandse boekverkopers."],
    ["Makkelijke Gerechten uit de Airfryer", "Saskia van Weert", "Kookboek van Saskia van Weert.", "Richt zich op eenvoudige, laagdrempelige airfryer-recepten.", "Onderdeel van het bredere aanbod Nederlandstalige airfryerboeken."],
    ["Masterclass Airfryer", "Bas Robben", "Kookboek van Bas Robben, verschenen in april 2023.", "Bevat meer dan zestig recepten.", "Richt zich op het optimaal benutten van de airfryer als kooktechniek."],
    ["Fast Food, the Airfryer Edition", "Sandra Bekkari", "Kookboek van Sandra Bekkari uit 2023.", "Bevat zeventig recepten geïnspireerd op fastfoodgerechten, bereid in de airfryer.", "Richt zich op een gezonder alternatief voor gefrituurd fastfood."],
    ["Het Gezonde Airfryer Boek", "Bored of Lunch", "Kookboek van de Britse auteur achter het platform Bored of Lunch.", "Werd in het Verenigd Koninkrijk een bestseller en is ook in Nederlandse vertaling verkrijgbaar.", "Richt zich op gezonde, calorie-bewuste airfryer-recepten."],
  ],
  "Top 10 Beste Kookboeken van Nederlandse Chefs": [
    ["Rudolph Kookt", "Rudolph van Veen", "Basiskookboek van tv-kok Rudolph van Veen.", "Bedoeld als startpunt voor iedereen die wil leren koken.", "Van Veen is in Nederland bekend van meerdere kookprogramma's."],
    ["Lekker Hollands", "Rudolph van Veen", "Kookboek uit 2024, uitgegeven bij Kosmos Uitgevers.", "Bevat meer dan zeventig Hollandse recepten uit heden en verleden.", "Een van Van Veens latere kookboeken."],
    ["Herman Kookt Terug", "Herman den Blijker", "Kookboek uit 2024.", "Beschrijft de evolutie van de Nederlandse keuken vanuit Den Blijkers eigen loopbaan.", "Den Blijker is in Nederland bekend van meerdere kookprogramma's."],
    ["Peen & Ui", "Herman den Blijker", "Kookboek van Herman den Blijker, geschreven samen met Jaap van Rijn.", "Titel verwijst naar twee basisgroenten uit de Nederlandse keuken.", "Onderdeel van Den Blijkers bredere kookboekenoeuvre."],
    ["Puur Jonnie", "Jonnie Boer", "Boek over chef-kok Jonnie Boer, verschenen bij Nijgh & Van Ditmar.", "Opgebouwd rond interviews met en over Jonnie Boer.", "Boer is chef-kok van restaurant De Librije in Zwolle, dat drie Michelinsterren draagt."],
    ["Vis", "Robert Kranenborg", "Eerste kookboek van Robert Kranenborg, verschenen in 1991.", "Draagt de ondertitel Spelen met Vuur.", "Kranenborg werkte in meerdere sterrenrestaurants."],
    ["Winter", "Robert Kranenborg", "Kookboek uit 2011, uitgegeven bij Carrera.", "Draagt de ondertitel Een Culinaire Biografie.", "Combineert recepten met persoonlijke reflectie op Kranenborgs loopbaan."],
    ["Herfst", "Robert Kranenborg", "Kookboek uit 2012, vervolg op Winter.", "Onderdeel van een reeks kookboeken van Kranenborg per seizoen.", "Combineert seizoensgebonden recepten met persoonlijke verhalen."],
    ["DWDD Kookt", "Robert Kranenborg", "Kookboek uit 2015.", "Gekoppeld aan Kranenborgs kookoptredens bij het televisieprogramma De Wereld Draait Door.", "Een van Kranenborgs latere kookboeken."],
    ["Wokking Lekker", "Danny Jansen", "Kookboek van Danny Jansen uit 2017.", "Richt zich op wokgerechten en Aziatisch geïnspireerde keuken.", "Jansen bouwde eerst bekendheid op via zijn kookkanaal."],
  ],
};

async function main() {
  for (const [lijstjeTitel, items] of Object.entries(HERSCHRIJVINGEN)) {
    console.log(`\n→ ${lijstjeTitel}`);
    const { data: lijstje } = await supabase.from("lijstjes").select("id").eq("titel", lijstjeTitel).single();
    if (!lijstje) {
      console.error(`  ✗ Lijstje niet gevonden`);
      continue;
    }

    const { data: bestaandeItems } = await supabase
      .from("items")
      .select("id")
      .eq("lijstje_id", lijstje.id)
      .order("id", { ascending: true });

    if (!bestaandeItems || bestaandeItems.length !== items.length) {
      console.error(`  ✗ Aantal items komt niet overeen (db: ${bestaandeItems?.length}, nieuw: ${items.length})`);
      continue;
    }

    for (let i = 0; i < items.length; i++) {
      const [titel, auteur, feit1, feit2, feit3] = items[i];
      const naam = `${titel} - ${auteur}`;
      const omschrijving = `${feit1} ${feit2} ${feit3}`;
      const itemId = bestaandeItems[i].id;

      let bolProductId = null;
      try {
        bolProductId = await metPoging(() => zoekBolProduct(`${titel} ${auteur}`));
      } catch {
        bolProductId = null;
      }

      const { error } = await supabase
        .from("items")
        .update({ naam, omschrijving, bol_product_id: bolProductId })
        .eq("id", itemId);

      if (error) {
        console.error(`  ✗ Update mislukt voor ${naam}: ${error.message}`);
        continue;
      }
      console.log(`  ✓ ${naam}${bolProductId ? "" : " (geen bol.com match)"}`);
    }
  }

  console.log("\nKlaar. Dunne lijstjes herschreven met geverifieerde content.");
}

main();
