// Auteurslijstjes: internationale schrijvers (25 lijstjes).
// Sommige auteurs hebben een kleiner oeuvre dan 10 titels (bijv. Dan Brown,
// Khaled Hosseini, Jane Austen) - daar staan bewust minder dan 10 items in,
// in plaats van items te verzinnen om aan tien te komen.
// Run met: node scripts/seed-auteurs-internationaal.mjs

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

const AUTEUR = (naam) => `an artistic writer's desk with a typewriter and stacks of books, literary portrait atmosphere, tribute to ${naam}`;

// items: [titel, auteur, feit1, feit2, feit3]
const LIJSTJES = [
  {
    titel: "Top 10 Beste Boeken van Agatha Christie",
    categorieSlug: "thrillers-spanning",
    omschrijving: "Agatha Christie schreef tussen 1920 en haar dood in 1976 tientallen detectiveromans. Ze geldt als de bestverkochte fictieschrijver aller tijden.",
    scenePrompt: AUTEUR("Agatha Christie"),
    items: [
      ["Murder on the Orient Express", "Agatha Christie", "Roman uit 1934.", "Speurder Hercule Poirot lost een moord op tijdens een treinreis.", "Werd meermaals verfilmd, onder meer in 1974 en 2017."],
      ["And Then There Were None", "Agatha Christie", "Roman uit 1939.", "Tien vreemden worden op een geïsoleerd eiland een voor een vermoord.", "Met naar schatting meer dan honderd miljoen verkochte exemplaren een van de bestverkochte boeken ooit."],
      ["The Murder of Roger Ackroyd", "Agatha Christie", "Roman uit 1926.", "Geldt als een van de eerste detectiveromans met een verrassende verteltruc.", "Wordt vaak genoemd als Christies meest vernieuwende plot."],
      ["Death on the Nile", "Agatha Christie", "Roman uit 1937.", "Speelt zich af tijdens een cruise over de Nijl in Egypte.", "In 2022 opnieuw verfilmd, na een eerdere verfilming in 1978."],
      ["The ABC Murders", "Agatha Christie", "Roman uit 1936.", "Hercule Poirot jaagt op een moordenaar die slachtoffers kiest op alfabetische volgorde.", "Geldt als een van Christies meest geprezen plots."],
      ["Endless Night", "Agatha Christie", "Roman uit 1967.", "Wijkt qua opzet af van Christies gebruikelijke detectiveformat.", "Christie noemde het zelf een van haar favoriete eigen boeken."],
      ["Curtain: Poirot's Last Case", "Agatha Christie", "Roman geschreven in de jaren veertig, uitgegeven in 1975.", "Beschrijft het laatste geval en de dood van Hercule Poirot.", "Poirot kreeg als eerste fictief personage een overlijdensbericht in The New York Times."],
      ["A Murder Is Announced", "Agatha Christie", "Roman uit 1950, met detective Miss Marple.", "Draait om een moord die vooraf wordt aangekondigd in een lokale krant.", "Behoort tot de bekendste Miss Marple-romans."],
      ["The Mysterious Affair at Styles", "Agatha Christie", "Debuutroman van Agatha Christie uit 1920.", "Introduceerde het personage Hercule Poirot.", "Werd aanvankelijk door meerdere uitgevers afgewezen."],
      ["Sleeping Murder", "Agatha Christie", "Roman geschreven in de jaren veertig, postuum uitgegeven in 1976.", "De laatste Miss Marple-roman die verscheen.", "Christie schreef het boek decennia voor publicatie, als afsluiting van de reeks."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van J.K. Rowling",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "J.K. Rowling schreef naast de Harry Potter-reeks ook werk voor volwassenen, deels onder het pseudoniem Robert Galbraith.",
    scenePrompt: AUTEUR("J.K. Rowling"),
    items: [
      ["Harry Potter and the Philosopher's Stone", "J.K. Rowling", "Roman uit 1997.", "Het eerste deel van de zevendelige Harry Potter-reeks.", "Werd aanvankelijk door twaalf uitgevers afgewezen."],
      ["Harry Potter and the Chamber of Secrets", "J.K. Rowling", "Roman uit 1998, tweede deel van de reeks.", "Introduceert onder meer het personage Dobby.", "Draait om een geheime kamer binnen Zweinstein."],
      ["Harry Potter and the Prisoner of Azkaban", "J.K. Rowling", "Roman uit 1999, derde deel van de reeks.", "Introduceert Sirius Zwarts.", "Wordt vaak genoemd als een van de sterkste delen uit de reeks."],
      ["Harry Potter and the Goblet of Fire", "J.K. Rowling", "Roman uit 2000, vierde deel van de reeks.", "Draait om het Toernooi voor Drie Tovenaarsscholen.", "Aanzienlijk langer dan de eerste drie delen."],
      ["Harry Potter and the Deathly Hallows", "J.K. Rowling", "Roman uit 2007, zevende en laatste deel van de reeks.", "Sluit het verhaal van Harry Potter af.", "Verkocht binnen 24 uur na verschijning meer dan elf miljoen exemplaren."],
      ["The Casual Vacancy", "J.K. Rowling", "Roman uit 2012.", "Rowlings eerste roman voor volwassenen, los van de Harry Potter-wereld.", "Speelt zich af in een Engels dorp na de plotselinge dood van een gemeenteraadslid."],
      ["The Cuckoo's Calling", "Robert Galbraith", "Roman uit 2013, gepubliceerd onder het pseudoniem van J.K. Rowling.", "Introduceert privédetective Cormoran Strike.", "Rowlings auteurschap kwam pas na publicatie aan het licht."],
      ["Fantastic Beasts and Where to Find Them", "J.K. Rowling", "Uitgegeven in 2001 als fictief schoolboek uit de Harry Potter-wereld.", "De opbrengst ging destijds naar het goede doel Comic Relief.", "Vormde later de basis voor een eigen filmreeks."],
      ["The Tales of Beedle the Bard", "J.K. Rowling", "Uitgegeven in 2008.", "Een verzameling fictieve sprookjes uit de Harry Potter-wereld.", "Bevat het verhaal van De Relieken van de Dood."],
      ["Harry Potter and the Cursed Child", "J.K. Rowling, John Tiffany en Jack Thorne", "Toneelscript uit 2016.", "Speelt zich negentien jaar na het laatste boek af.", "Ging in 2016 in Londen in première als toneelstuk."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van George R.R. Martin",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "George R.R. Martin is vooral bekend van A Song of Ice and Fire, maar schreef ook daarbuiten sciencefiction en fantasy.",
    scenePrompt: AUTEUR("George R.R. Martin"),
    items: [
      ["A Game of Thrones", "George R.R. Martin", "Roman uit 1996.", "Het eerste deel van A Song of Ice and Fire.", "Vormde de basis voor de televisieserie Game of Thrones."],
      ["A Clash of Kings", "George R.R. Martin", "Roman uit 1998, tweede deel van de reeks.", "Behandelt de strijd tussen meerdere aanspraakmakers op de troon.", "Won de Locus Award voor beste fantasyroman."],
      ["A Storm of Swords", "George R.R. Martin", "Roman uit 2000, derde deel van de reeks.", "Bevat enkele van de bekendste plotwendingen uit de reeks.", "Werd voor de televisiebewerking over twee seizoenen verdeeld."],
      ["A Feast for Crows", "George R.R. Martin", "Roman uit 2005, vierde deel van de reeks.", "Volgt vanwege de lengte van het manuscript slechts een deel van de personages.", "Verscheen vijf jaar na het vorige deel."],
      ["A Dance with Dragons", "George R.R. Martin", "Roman uit 2011, vijfde deel van de reeks.", "Loopt qua tijdlijn deels parallel aan A Feast for Crows.", "De twee resterende geplande delen zijn nog niet verschenen."],
      ["Fire & Blood", "George R.R. Martin", "Boek uit 2018.", "Beschrijft de geschiedenis van het huis Targaryen.", "Vormde de basis voor de televisieserie House of the Dragon."],
      ["The World of Ice & Fire", "George R.R. Martin, Elio García en Linda Antonsson", "Naslagwerk uit 2014.", "Beschrijft de bredere geschiedenis en geografie van de wereld van A Song of Ice and Fire.", "Bevat uitgebreide illustraties en kaarten."],
      ["Dying of the Light", "George R.R. Martin", "Sciencefiction-debuutroman van George R.R. Martin uit 1977.", "Speelt zich af op een planeet die langzaam afkoelt.", "Geschreven ruim voor Martins doorbraak met fantasy."],
      ["Tuf Voyaging", "George R.R. Martin", "Sciencefictionroman uit 1986.", "Volgt een reizende koopman met een machtig ecologisch ruimteschip.", "Bundelt eerder los gepubliceerde verhalen tot een doorlopend geheel."],
      ["Nightflyers", "George R.R. Martin", "Sciencefictionnovelle uit 1980.", "Speelt zich af aan boord van een ruimteschip met een mysterieuze kapitein.", "Werd zowel in 1987 als in 2018 verfilmd of bewerkt tot serie."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Dan Brown",
    categorieSlug: "thrillers-spanning",
    omschrijving: "Dan Brown is vooral bekend van zijn Robert Langdon-thrillers. Zijn oeuvre is kleiner dan tien titels, dus deze lijst bevat zijn volledige bibliografie.",
    scenePrompt: AUTEUR("Dan Brown"),
    items: [
      ["Digital Fortress", "Dan Brown", "Debuutroman van Dan Brown uit 1998.", "Draait om codebreken bij de Amerikaanse inlichtingendienst NSA.", "Staat los van de latere Robert Langdon-reeks."],
      ["Angels & Demons", "Dan Brown", "Roman uit 2000, eerste boek met symboloog Robert Langdon.", "Speelt zich grotendeels af in Vaticaanstad.", "In 2009 verfilmd, na het succes van The Da Vinci Code."],
      ["Deception Point", "Dan Brown", "Roman uit 2001.", "Draait om een omstreden ontdekking van de NASA.", "Staat, net als Digital Fortress, los van de Robert Langdon-reeks."],
      ["The Da Vinci Code", "Dan Brown", "Roman uit 2003.", "Volgt symboloog Robert Langdon op zoek naar een verborgen geheim rond de Heilige Graal.", "Een van de bestverkochte romans ooit, met meer dan tachtig miljoen verkochte exemplaren."],
      ["The Lost Symbol", "Dan Brown", "Roman uit 2009.", "Speelt zich af in Washington D.C., rond de vrijmetselarij.", "Verkocht een miljoen exemplaren op de eerste verkoopdag."],
      ["Inferno", "Dan Brown", "Roman uit 2013.", "Geïnspireerd op Dante's De Goddelijke Komedie.", "In 2016 verfilmd met Tom Hanks."],
      ["Origin", "Dan Brown", "Roman uit 2017.", "Behandelt vragen rond kunstmatige intelligentie en de oorsprong van het leven.", "Speelt zich grotendeels af in Spanje."],
      ["Wild Symphony", "Dan Brown", "Geïllustreerd kinderboek uit 2020.", "Gaat vergezeld van bijbehorende muziek, gecomponeerd door Brown zelf.", "Een uitzondering binnen Browns verder volwassen thrillergeoriënteerde oeuvre."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van John Grisham",
    categorieSlug: "thrillers-spanning",
    omschrijving: "John Grisham herdefinieerde vanaf eind jaren tachtig de juridische thriller met romans die vaak rond een rechtszaak draaien.",
    scenePrompt: AUTEUR("John Grisham"),
    items: [
      ["A Time to Kill", "John Grisham", "Debuutroman van John Grisham uit 1989.", "Speelt zich af rond een rechtszaak in Mississippi.", "Werd aanvankelijk door tientallen uitgevers afgewezen."],
      ["The Firm", "John Grisham", "Roman uit 1991.", "Volgt een jonge advocaat die ontdekt dat zijn nieuwe werkgever banden heeft met de maffia.", "Verfilmd in 1993 met Tom Cruise."],
      ["The Pelican Brief", "John Grisham", "Roman uit 1992.", "Volgt een rechtenstudente die een complot rond twee vermoorde rechters ontdekt.", "In 1993 verfilmd met Julia Roberts."],
      ["The Client", "John Grisham", "Roman uit 1993.", "Volgt een elfjarige jongen die getuige is van een misdaad.", "In 1994 verfilmd."],
      ["The Rainmaker", "John Grisham", "Roman uit 1995.", "Volgt een net afgestudeerde advocaat en zijn eerste grote rechtszaak.", "In 1997 verfilmd door Francis Ford Coppola."],
      ["The Runaway Jury", "John Grisham", "Roman uit 1996.", "Draait om jurymanipulatie tijdens een rechtszaak tegen een wapenfabrikant.", "In 2003 verfilmd."],
      ["The Testament", "John Grisham", "Roman uit 1999.", "Draait om een omstreden erfeniskwestie.", "Speelt zich deels af in de Braziliaanse jungle."],
      ["A Painted House", "John Grisham", "Roman uit 2001.", "Wijkt af van Grishams gebruikelijke juridische thrillers.", "Speelt zich af op een katoenplantage in de jaren vijftig."],
      ["Sycamore Row", "John Grisham", "Roman uit 2013, vervolg op A Time to Kill.", "Keert terug naar personages uit Grishams debuutroman.", "Draait opnieuw om een rechtszaak in Mississippi."],
      ["Camino Island", "John Grisham", "Roman uit 2017.", "Draait om de diefstal van zeldzame originele manuscripten.", "Wijkt qua toon af van Grishams gebruikelijke juridische thrillers."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Nicholas Sparks",
    categorieSlug: "romans",
    omschrijving: "Nicholas Sparks schrijft sinds de jaren negentig romantische drama's, waarvan er meerdere zijn verfilmd.",
    scenePrompt: AUTEUR("Nicholas Sparks"),
    items: [
      ["The Notebook", "Nicholas Sparks", "Debuutroman van Nicholas Sparks uit 1996.", "Vertelt over een levenslange liefde, verteld vanuit een verpleeghuis.", "In 2004 verfilmd."],
      ["Message in a Bottle", "Nicholas Sparks", "Roman uit 1998.", "Draait om een vrouw die een liefdesbrief in een fles op het strand vindt.", "In 1999 verfilmd met Kevin Costner."],
      ["A Walk to Remember", "Nicholas Sparks", "Roman uit 1999.", "Volgt een romance tussen twee tegengestelde middelbare scholieren.", "In 2002 verfilmd."],
      ["Nights in Rodanthe", "Nicholas Sparks", "Roman uit 2002.", "Speelt zich af aan de kust van North Carolina.", "In 2008 verfilmd met Richard Gere en Diane Lane."],
      ["The Choice", "Nicholas Sparks", "Roman uit 2007.", "Draait om een moeilijke medische beslissing binnen een huwelijk.", "In 2016 verfilmd."],
      ["Dear John", "Nicholas Sparks", "Roman uit 2006.", "Volgt een langeafstandsrelatie tijdens een legeruitzending.", "In 2010 verfilmd met Channing Tatum."],
      ["The Last Song", "Nicholas Sparks", "Roman uit 2009.", "Geschreven parallel aan de gelijknamige film.", "Bracht destijds Miley Cyrus in een van haar eerste filmrollen."],
      ["Safe Haven", "Nicholas Sparks", "Roman uit 2010.", "Combineert een romance met een thrillerelement.", "In 2013 verfilmd."],
      ["The Longest Ride", "Nicholas Sparks", "Roman uit 2013.", "Volgt twee parallelle liefdesverhalen uit verschillende generaties.", "In 2015 verfilmd."],
      ["Every Breath", "Nicholas Sparks", "Roman uit 2018.", "Speelt zich deels af aan de Zuid-Afrikaanse kust.", "Een van Sparks' latere romans."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Nora Roberts",
    categorieSlug: "romans",
    omschrijving: "Nora Roberts is met honderden gepubliceerde titels een van de meest productieve romanceauteurs ter wereld. Deze selectie geeft een breed beeld van haar oeuvre.",
    scenePrompt: AUTEUR("Nora Roberts"),
    items: [
      ["Vision in White", "Nora Roberts", "Roman uit 2009, eerste deel van de Bride Quartet.", "Volgt vier bevriende ondernemers die samen bruiloften organiseren.", "Een van Roberts' populairste hedendaagse reeksen."],
      ["Year One", "Nora Roberts", "Roman uit 2017.", "Eerste deel van de Chronicles of the One-trilogie.", "Combineert fantasy met een postapocalyptisch scenario."],
      ["The Witness", "Nora Roberts", "Op zichzelf staande roman uit 2012.", "Draait om een vrouw die na het getuigen van een misdrijf moet onderduiken.", "Combineert romance met een thrillerplot."],
      ["Northern Lights", "Nora Roberts", "Op zichzelf staande roman uit 2004.", "Speelt zich af in een afgelegen plaats in Alaska.", "In 2009 verfilmd voor televisie."],
      ["Blue Smoke", "Nora Roberts", "Op zichzelf staande roman uit 2005.", "Volgt een brandonderzoekster met een persoonlijke band met vuur.", "Combineert romance met een misdaadplot."],
      ["Angels Fall", "Nora Roberts", "Op zichzelf staande roman uit 2006.", "Speelt zich af in een klein bergstadje in Wyoming.", "Draait om een vrouw die getuige is van een moord."],
      ["Carolina Moon", "Nora Roberts", "Op zichzelf staande roman uit 2000.", "Speelt zich af in een klein stadje in South Carolina.", "Combineert romance met bovennatuurlijke elementen."],
      ["Montana Sky", "Nora Roberts", "Op zichzelf staande roman uit 1996.", "Volgt drie halfzussen die samen een ranch erven.", "Een van Roberts' bekendere op zichzelf staande romans uit de jaren negentig."],
      ["Tribute", "Nora Roberts", "Op zichzelf staande roman uit 2008.", "Volgt een voormalige kinderster die een landhuis verbouwt.", "Combineert romance met een mysterie uit het verleden van het huis."],
      ["Hideaway", "Nora Roberts", "Op zichzelf staande roman uit 2020.", "Speelt zich deels af binnen een familie van filmmakers.", "Een van Roberts' recentere op zichzelf staande romans."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Jodi Picoult",
    categorieSlug: "romans",
    omschrijving: "Jodi Picoult schrijft romans die vaak draaien om een moreel dilemma, regelmatig verteld vanuit meerdere perspectieven.",
    scenePrompt: AUTEUR("Jodi Picoult"),
    items: [
      ["My Sister's Keeper", "Jodi Picoult", "Roman uit 2004.", "Draait om een meisje dat als donor voor haar zieke zus is verwekt.", "In 2009 verfilmd met Cameron Diaz."],
      ["Nineteen Minutes", "Jodi Picoult", "Roman uit 2007.", "Behandelt de nasleep van een schietpartij op een middelbare school.", "Verteld vanuit meerdere perspectieven en tijdlijnen."],
      ["The Pact", "Jodi Picoult", "Roman uit 1998.", "Draait om een vermeende zelfmoordpact tussen twee tieners.", "Een van Picoults vroegere romans."],
      ["Plain Truth", "Jodi Picoult", "Roman uit 2000.", "Speelt zich af binnen een Amish-gemeenschap.", "Draait om een verdachte babysterfte."],
      ["Handle with Care", "Jodi Picoult", "Roman uit 2009.", "Behandelt een rechtszaak rond een aangeboren aandoening.", "Verteld vanuit het perspectief van meerdere gezinsleden."],
      ["House Rules", "Jodi Picoult", "Roman uit 2010.", "Volgt een tiener met autisme die verdacht wordt van moord.", "Behandelt hoe autisme wordt waargenomen binnen het rechtssysteem."],
      ["Leaving Time", "Jodi Picoult", "Roman uit 2014.", "Combineert een vermiste-moederverhaal met onderzoek naar olifantengedrag.", "Bevat een bekende plotwending aan het einde."],
      ["Small Great Things", "Jodi Picoult", "Roman uit 2016.", "Behandelt racisme binnen de Amerikaanse gezondheidszorg.", "Verteld vanuit drie verschillende perspectieven."],
      ["The Storyteller", "Jodi Picoult", "Roman uit 2013.", "Behandelt de nasleep van de Holocaust over meerdere generaties.", "Combineert een hedendaags verhaal met historische hoofdstukken."],
      ["Mad Honey", "Jodi Picoult en Jennifer Finney Boylan", "Roman uit 2022.", "Geschreven samen met auteur Jennifer Finney Boylan.", "Behandelt onder meer thema's rond identiteit."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Liane Moriarty",
    categorieSlug: "fictie",
    omschrijving: "Liane Moriarty combineert in haar Australische romans huiselijke drama's met verrassende plotwendingen.",
    scenePrompt: AUTEUR("Liane Moriarty"),
    items: [
      ["Big Little Lies", "Liane Moriarty", "Roman uit 2014.", "Speelt zich af onder ouders op een Australische basisschool.", "In 2017 bewerkt tot een bekroonde televisieserie."],
      ["Nine Perfect Strangers", "Liane Moriarty", "Roman uit 2018.", "Speelt zich af tijdens een retraite in een afgelegen wellnessresort.", "In 2021 bewerkt tot een televisieserie."],
      ["The Husband's Secret", "Liane Moriarty", "Roman uit 2013.", "Draait om een brief die een groot geheim onthult.", "Stond wekenlang op de bestsellerlijst van The New York Times."],
      ["Truly Madly Guilty", "Liane Moriarty", "Roman uit 2016.", "Draait om een barbecue die uitloopt op een incident met verstrekkende gevolgen.", "Verteld via twee tijdlijnen rond dezelfde gebeurtenis."],
      ["Apples Never Fall", "Liane Moriarty", "Roman uit 2021.", "Draait om de verdwijning van een moeder binnen een hecht gezin.", "In 2024 bewerkt tot een televisieserie."],
      ["What Alice Forgot", "Liane Moriarty", "Roman uit 2009.", "Volgt een vrouw die na een black-out tien jaar van haar geheugen kwijt is.", "Een van Moriarty's eerdere, veelgeprezen romans."],
      ["Three Wishes", "Liane Moriarty", "Debuutroman van Liane Moriarty uit 2004.", "Volgt een drieling met een hechte, complexe band.", "Verscheen aanvankelijk onder een licht andere titel in Australië."],
      ["The Last Anniversary", "Liane Moriarty", "Roman uit 2005.", "Draait om een decennialang mysterie op een klein Australisch eiland.", "Een van Moriarty's vroegere romans."],
      ["The Hypnotist's Love Story", "Liane Moriarty", "Roman uit 2011.", "Volgt een hypnotherapeute die verliefd wordt op een cliënt met een verontrustend verleden.", "Combineert romance met een lichte thrillerlijn."],
      ["Here One Moment", "Liane Moriarty", "Roman uit 2024.", "Draait om een vrouw die tijdens een vlucht passagiers hun doodsoorzaak voorspelt.", "Een van Moriarty's meest recente romans."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Haruki Murakami",
    categorieSlug: "fictie",
    omschrijving: "Haruki Murakami combineert in zijn romans magisch realisme met alledaagse, vaak melancholische personages.",
    scenePrompt: AUTEUR("Haruki Murakami"),
    items: [
      ["Norwegian Wood", "Haruki Murakami", "Roman van Haruki Murakami uit 1987.", "Speelt zich af in het Tokio van de jaren zestig.", "Het boek dat Murakami internationaal bekend maakte."],
      ["Kafka on the Shore", "Haruki Murakami", "Roman uit 2002.", "Volgt twee verhaallijnen die uiteindelijk samenkomen.", "Won de World Fantasy Award."],
      ["1Q84", "Haruki Murakami", "Roman in drie delen, verschenen tussen 2009 en 2010.", "Speelt zich af in een alternatieve versie van 1984 in Tokio.", "Een van Murakami's meest omvangrijke werken."],
      ["The Wind-Up Bird Chronicle", "Haruki Murakami", "Roman, verschenen tussen 1994 en 1995.", "Combineert alledaagse gebeurtenissen met surrealistische elementen.", "Won de Yomiuri Literary Award."],
      ["A Wild Sheep Chase", "Haruki Murakami", "Roman uit 1982.", "Derde roman van Murakami en de eerste die internationaal aandacht kreeg.", "Combineert een zoektocht naar een mysterieus schaap met surrealistische elementen."],
      ["Hard-Boiled Wonderland and the End of the World", "Haruki Murakami", "Roman uit 1985.", "Wisselt tussen twee parallelle verhaallijnen.", "Won de Tanizaki Prize."],
      ["Colorless Tsukuru Tazaki and His Years of Pilgrimage", "Haruki Murakami", "Roman uit 2013.", "Volgt een man die op zoek gaat naar de reden waarom oude vrienden hem verstootten.", "Verkocht in Japan meer dan een miljoen exemplaren in de eerste week."],
      ["Sputnik Sweetheart", "Haruki Murakami", "Roman uit 1999.", "Draait om een onbeantwoorde liefde en een mysterieuze verdwijning.", "Een van Murakami's kortere romans."],
      ["After Dark", "Haruki Murakami", "Roman uit 2004.", "Speelt zich volledig af tijdens één nacht in Tokio.", "Geschreven in een ongebruikelijke, filmische verteltrant."],
      ["What I Talk About When I Talk About Running", "Haruki Murakami", "Memoires uit 2007.", "Combineert Murakami's ervaringen als hardloper met reflecties op schrijven.", "Wijkt af van zijn fictiewerk als non-fictieboek."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Gabriel García Márquez",
    categorieSlug: "fictie",
    omschrijving: "Gabriel García Márquez geldt als grondlegger van het magisch realisme in de Latijns-Amerikaanse literatuur.",
    scenePrompt: AUTEUR("Gabriel García Márquez"),
    items: [
      ["One Hundred Years of Solitude", "Gabriel García Márquez", "Roman uit 1967.", "Vertelt de geschiedenis van de familie Buendía in het fictieve dorp Macondo.", "García Márquez ontving in 1982 de Nobelprijs voor Literatuur."],
      ["Love in the Time of Cholera", "Gabriel García Márquez", "Roman uit 1985.", "Volgt een liefde die zich over meer dan vijftig jaar uitstrekt.", "In 2007 verfilmd."],
      ["Chronicle of a Death Foretold", "Gabriel García Márquez", "Roman uit 1981.", "Reconstrueert een aangekondigde moord vanuit meerdere perspectieven.", "Gebaseerd op een werkelijke gebeurtenis in Colombia."],
      ["The Autumn of the Patriarch", "Gabriel García Márquez", "Roman uit 1975.", "Beschrijft het leven van een fictieve Latijns-Amerikaanse dictator.", "Geschreven in een kenmerkende, langgerekte stijl zonder veel hoofdstukindeling."],
      ["No One Writes to the Colonel", "Gabriel García Márquez", "Novelle uit 1961.", "Volgt een verarmde voormalige kolonel die op zijn pensioen wacht.", "Een van García Márquez' vroegere, kortere werken."],
      ["Of Love and Other Demons", "Gabriel García Márquez", "Roman uit 1994.", "Speelt zich af in het achttiende-eeuwse Colombia.", "Combineert een liefdesverhaal met kritiek op religieuze instituties."],
      ["Memories of My Melancholy Whores", "Gabriel García Márquez", "Roman uit 2004.", "García Márquez' laatste gepubliceerde roman.", "Een korte, controversieel ontvangen roman."],
      ["Living to Tell the Tale", "Gabriel García Márquez", "Memoires uit 2002.", "Beschrijft het eerste deel van García Márquez' leven, tot aan zijn journalistieke carrière.", "Gepland als eerste deel van een reeks memoires."],
      ["Leaf Storm", "Gabriel García Márquez", "Debuutroman van Gabriel García Márquez uit 1955.", "Speelt zich, net als veel later werk, af in het fictieve Macondo.", "Introduceerde al vroeg elementen van het latere magisch realisme."],
      ["News of a Kidnapping", "Gabriel García Márquez", "Non-fictieboek uit 1996.", "Reconstrueert een reeks ontvoeringen door het Colombiaanse drugskartel van Pablo Escobar.", "Gebaseerd op uitgebreide journalistieke research."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Ernest Hemingway",
    categorieSlug: "fictie",
    omschrijving: "Ernest Hemingway staat bekend om zijn sobere, directe schrijfstijl. Hij ontving in 1954 de Nobelprijs voor Literatuur.",
    scenePrompt: AUTEUR("Ernest Hemingway"),
    items: [
      ["The Old Man and the Sea", "Ernest Hemingway", "Novelle uit 1952.", "Vertelt over een Cubaanse visser in gevecht met een enorme marlijn.", "Won in 1953 de Pulitzerprijs."],
      ["A Farewell to Arms", "Ernest Hemingway", "Roman uit 1929.", "Speelt zich af tijdens de Eerste Wereldoorlog.", "Gebaseerd op Hemingways eigen ervaringen als ambulancechauffeur in Italië."],
      ["For Whom the Bell Tolls", "Ernest Hemingway", "Roman uit 1940.", "Speelt zich af tijdens de Spaanse Burgeroorlog.", "In 1943 verfilmd met Gary Cooper."],
      ["The Sun Also Rises", "Ernest Hemingway", "Roman uit 1926.", "Volgt een groep Amerikaanse en Britse expats in Europa na de Eerste Wereldoorlog.", "Geldt als een sleutelwerk van de zogeheten Lost Generation."],
      ["A Moveable Feast", "Ernest Hemingway", "Memoires, postuum uitgegeven in 1964.", "Beschrijft Hemingways jaren als jonge schrijver in Parijs.", "Voltooid kort voor zijn dood in 1961."],
      ["To Have and Have Not", "Ernest Hemingway", "Roman uit 1937.", "Speelt zich af rond Key West en Cuba tijdens de Grote Depressie.", "In 1944 verfilmd met Humphrey Bogart."],
      ["Death in the Afternoon", "Ernest Hemingway", "Non-fictieboek uit 1932.", "Behandelt de Spaanse stierenvechttraditie.", "Combineert reportage met Hemingways persoonlijke fascinatie voor het onderwerp."],
      ["Islands in the Stream", "Ernest Hemingway", "Roman, postuum uitgegeven in 1970.", "Onvoltooid gebleven bij Hemingways dood en later door zijn weduwe geredigeerd.", "Speelt zich deels af rond Cuba tijdens de Tweede Wereldoorlog."],
      ["Men Without Women", "Ernest Hemingway", "Verhalenbundel uit 1927.", "Bevat onder meer het bekende korte verhaal The Killers.", "Een van Hemingways vroegere gepubliceerde werken."],
      ["The Garden of Eden", "Ernest Hemingway", "Roman, onvoltooid nagelaten en postuum uitgegeven in 1986.", "Behandelt thema's rond identiteit en huwelijk.", "Ingekort en geredigeerd uitgegeven, decennia na Hemingways dood."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Jane Austen",
    categorieSlug: "romans",
    omschrijving: "Jane Austen publiceerde in het begin van de negentiende eeuw zes voltooide romans. Deze lijst bevat haar volledige gepubliceerde oeuvre, inclusief onvoltooid werk.",
    scenePrompt: AUTEUR("Jane Austen"),
    items: [
      ["Pride and Prejudice", "Jane Austen", "Roman uit 1813.", "Draait om de relatie tussen Elizabeth Bennet en Mr. Darcy.", "Een van de meest heruitgegeven romans in de Engelse taal."],
      ["Sense and Sensibility", "Jane Austen", "Debuutroman van Jane Austen uit 1811.", "Volgt de zussen Elinor en Marianne Dashwood.", "Werd aanvankelijk anoniem gepubliceerd, als geschreven 'door een dame'."],
      ["Emma", "Jane Austen", "Roman uit 1815.", "Volgt een welgestelde jonge vrouw die zich bezighoudt met koppelen.", "Austen omschreef de hoofdpersoon zelf als iemand die niemand behalve zijzelf erg aardig zou vinden."],
      ["Mansfield Park", "Jane Austen", "Roman uit 1814.", "Volgt een jonge vrouw die opgroeit bij welgestelde familieleden.", "Wordt gezien als een van Austens moreel meer complexe romans."],
      ["Persuasion", "Jane Austen", "Roman, postuum uitgegeven in 1817.", "Austens laatste voltooide roman.", "Draait om een tweede kans op liefde jaren na een verbroken verloving."],
      ["Northanger Abbey", "Jane Austen", "Roman, postuum uitgegeven in 1817.", "Parodieert de destijds populaire gotische roman.", "Een van Austens vroegst geschreven, maar laatst gepubliceerde romans."],
      ["Lady Susan", "Jane Austen", "Korte briefroman, geschreven rond 1794, postuum uitgegeven in 1871.", "Volgt een berekenende, manipulatieve weduwe.", "In 2016 losjes verfilmd als Love & Friendship."],
      ["Sanditon", "Jane Austen", "Onvoltooide roman, geschreven in 1817.", "Austen werkte eraan tot kort voor haar dood.", "Diende later als basis voor een televisiebewerking."],
      ["The Watsons", "Jane Austen", "Onvoltooide roman, geschreven rond 1804.", "Nooit door Austen zelf afgemaakt.", "Later door andere auteurs op eigen wijze voltooid uitgegeven."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Charles Dickens",
    categorieSlug: "fictie",
    omschrijving: "Charles Dickens publiceerde zijn romans vaak eerst als feuilleton, in afleveringen in tijdschriften.",
    scenePrompt: AUTEUR("Charles Dickens"),
    items: [
      ["A Christmas Carol", "Charles Dickens", "Novelle uit 1843.", "Vertelt over de vrek Ebenezer Scrooge, bezocht door drie geesten.", "Werd ontelbare keren verfilmd en bewerkt."],
      ["Oliver Twist", "Charles Dickens", "Roman, verschenen tussen 1837 en 1839.", "Volgt een weesjongen in het criminele Londen.", "Een van de eerste Engelse romans met een kind als hoofdpersoon."],
      ["Great Expectations", "Charles Dickens", "Roman, verschenen tussen 1860 en 1861.", "Volgt de wees Pip en zijn onverwachte fortuin.", "Wordt vaak gezien als Dickens' meest volwassen werk."],
      ["A Tale of Two Cities", "Charles Dickens", "Roman uit 1859.", "Speelt zich af in Londen en Parijs tijdens de Franse Revolutie.", "Een van de bestverkochte romans ooit gepubliceerd."],
      ["David Copperfield", "Charles Dickens", "Roman, verschenen tussen 1849 en 1850.", "Bevat sterk autobiografische elementen.", "Dickens noemde het zelf zijn favoriete eigen boek."],
      ["Bleak House", "Charles Dickens", "Roman, verschenen tussen 1852 en 1853.", "Bekritiseert het Engelse rechtssysteem via een langlopende erfeniszaak.", "Bevat een van de eerste politiedetectives in de Engelse literatuur."],
      ["Nicholas Nickleby", "Charles Dickens", "Roman, verschenen tussen 1838 en 1839.", "Bekritiseert onder meer misstanden op Engelse kostscholen.", "Een van Dickens' vroegere, komischere romans."],
      ["The Pickwick Papers", "Charles Dickens", "Debuutroman van Charles Dickens, verschenen tussen 1836 en 1837.", "Volgt de avonturen van de excentrieke heer Pickwick en zijn vrienden.", "Maakte Dickens op jonge leeftijd al beroemd."],
      ["Hard Times", "Charles Dickens", "Roman uit 1854.", "Bekritiseert het utilitarisme en de industrialisatie.", "Een van Dickens' kortere romans."],
      ["Little Dorrit", "Charles Dickens", "Roman, verschenen tussen 1855 en 1857.", "Bekritiseert onder meer het Engelse systeem van schuldgevangenissen.", "Deels geïnspireerd op Dickens' eigen jeugdervaringen met armoede."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Margaret Atwood",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "Margaret Atwood combineert literaire fictie met dystopische en speculatieve elementen.",
    scenePrompt: AUTEUR("Margaret Atwood"),
    items: [
      ["The Handmaid's Tale", "Margaret Atwood", "Roman uit 1985.", "Speelt zich af in een theocratische staat waar vrouwen fundamentele rechten zijn ontnomen.", "Werd in 2017 bewerkt tot een bekroonde televisieserie."],
      ["The Testaments", "Margaret Atwood", "Roman uit 2019, vervolg op The Handmaid's Tale.", "Speelt zich vijftien jaar na het eerste boek af.", "Won de Booker Prize."],
      ["Alias Grace", "Margaret Atwood", "Roman uit 1996.", "Gebaseerd op een werkelijke negentiende-eeuwse moordzaak in Canada.", "In 2017 bewerkt tot een miniserie."],
      ["Oryx and Crake", "Margaret Atwood", "Roman uit 2003.", "Speelt zich af na een wereldwijde ecologische catastrofe.", "Eerste deel van de MaddAddam-trilogie."],
      ["Cat's Eye", "Margaret Atwood", "Roman uit 1988.", "Volgt een kunstenares die terugblikt op een moeilijke jeugdvriendschap.", "Genomineerd voor de Booker Prize."],
      ["The Blind Assassin", "Margaret Atwood", "Roman uit 2000.", "Combineert meerdere verhaallagen binnen één roman.", "Won de Booker Prize."],
      ["Surfacing", "Margaret Atwood", "Roman uit 1972.", "Volgt een vrouw die terugkeert naar de Canadese wildernis van haar jeugd.", "Een van Atwoods vroegere, invloedrijke romans."],
      ["The Edible Woman", "Margaret Atwood", "Debuutroman van Margaret Atwood uit 1969.", "Verkent thema's rond identiteit en consumptie.", "Geschreven jaren voor publicatie."],
      ["MaddAddam", "Margaret Atwood", "Roman uit 2013, derde deel van de MaddAddam-trilogie.", "Sluit de verhaallijn van Oryx and Crake af.", "Combineert sciencefiction met satire."],
      ["Hag-Seed", "Margaret Atwood", "Roman uit 2016.", "Een hervertelling van Shakespeares The Tempest.", "Geschreven voor een reeks waarin auteurs Shakespeare-stukken herschrijven."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Neil Gaiman",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "Neil Gaiman schreef zowel stripverhalen als romans, vaak met mythologische en fantasy-elementen.",
    scenePrompt: AUTEUR("Neil Gaiman"),
    items: [
      ["American Gods", "Neil Gaiman", "Roman uit 2001.", "Draait om oude goden die in Amerika strijden om relevantie.", "In 2017 bewerkt tot een televisieserie."],
      ["Coraline", "Neil Gaiman", "Kinderboek uit 2002.", "Volgt een meisje dat een verontrustende spiegelwereld ontdekt.", "In 2009 verfilmd als stop-motionfilm."],
      ["Good Omens", "Neil Gaiman en Terry Pratchett", "Roman uit 1990.", "Combineert humor met een verhaal over de naderende apocalyps.", "In 2019 bewerkt tot een televisieserie."],
      ["Stardust", "Neil Gaiman", "Roman uit 1998.", "Een op zichzelf staand sprookjesachtig verhaal.", "In 2007 verfilmd."],
      ["Neverwhere", "Neil Gaiman", "Roman uit 1996.", "Speelt zich af in een verborgen wereld onder Londen.", "Oorspronkelijk geschreven als scenario voor een televisieserie."],
      ["The Graveyard Book", "Neil Gaiman", "Roman uit 2008.", "Volgt een jongen die opgroeit op een begraafplaats.", "Won in 2009 de Newbery Medal."],
      ["Anansi Boys", "Neil Gaiman", "Roman uit 2005.", "Volgt de zonen van de Afrikaanse spinnengod Anansi.", "Losjes verbonden met de wereld van American Gods."],
      ["The Sandman", "Neil Gaiman", "Stripreeks, gestart in 1989.", "Volgt Dream, een van de zeven Endless.", "Gaiman won voor de reeks als eerste striptekenaar een World Fantasy Award."],
      ["Norse Mythology", "Neil Gaiman", "Boek uit 2017.", "Hervertelt klassieke Noorse mythen in Gaimans eigen stijl.", "Gebaseerd op Gaimans levenslange fascinatie voor Noorse mythologie."],
      ["The Ocean at the End of the Lane", "Neil Gaiman", "Roman uit 2013.", "Volgt een man die terugkeert naar de plek van een vergeten jeugdervaring.", "Won de British National Book Award voor boek van het jaar."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Terry Pratchett",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "Terry Pratchett schreef met de Discworld-reeks meer dan veertig satirische fantasyromans.",
    scenePrompt: AUTEUR("Terry Pratchett"),
    items: [
      ["The Colour of Magic", "Terry Pratchett", "Roman uit 1983, eerste deel van de Discworld-reeks.", "Introduceert de plat-op-vier-olifanten-en-een-schildpad-wereld Discworld.", "Startpunt van een reeks van meer dan veertig boeken."],
      ["Mort", "Terry Pratchett", "Roman uit 1987, Discworld-deel.", "Volgt een jongen die als leerling in dienst treedt bij De Dood.", "Een van de eerste Discworld-boeken die internationale aandacht kreeg."],
      ["Guards! Guards!", "Terry Pratchett", "Roman uit 1989, Discworld-deel.", "Introduceert de Nachtwacht van Ankh-Morpork.", "Startpunt van een van de populairste subreeksen binnen Discworld."],
      ["Wyrd Sisters", "Terry Pratchett", "Roman uit 1988, Discworld-deel.", "Parodieert Shakespeares Macbeth.", "Introduceert een vast trio heksen binnen de reeks."],
      ["Small Gods", "Terry Pratchett", "Roman uit 1992, Discworld-deel.", "Behandelt religie en geloof op satirische wijze.", "Staat relatief op zichzelf binnen de bredere Discworld-reeks."],
      ["Good Omens", "Neil Gaiman en Terry Pratchett", "Roman uit 1990.", "Combineert humor met een verhaal over de naderende apocalyps.", "In 2019 bewerkt tot een televisieserie."],
      ["Going Postal", "Terry Pratchett", "Roman uit 2004, Discworld-deel.", "Volgt een oplichter die wordt aangesteld als postmeester.", "In 2010 bewerkt tot een televisiefilm."],
      ["The Wee Free Men", "Terry Pratchett", "Roman uit 2003, Discworld-deel gericht op jongere lezers.", "Introduceert het personage Tiffany Aching.", "Won de Locus Award voor beste jeugdroman."],
      ["Nation", "Terry Pratchett", "Roman uit 2008.", "Staat los van de Discworld-reeks.", "Speelt zich af na een verwoestende vloedgolf."],
      ["Thief of Time", "Terry Pratchett", "Roman uit 2001, Discworld-deel.", "Draait om monniken die de tijd bewaken.", "Won de Prometheus Award."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Isabel Allende",
    categorieSlug: "fictie",
    omschrijving: "Isabel Allende geldt als een van de bekendste hedendaagse Latijns-Amerikaanse auteurs, met werk dat vaak magisch realisme combineert met familiegeschiedenis.",
    scenePrompt: AUTEUR("Isabel Allende"),
    items: [
      ["The House of the Spirits", "Isabel Allende", "Debuutroman van Isabel Allende uit 1982.", "Volgt meerdere generaties van de familie Trueba in Chili.", "In 1993 verfilmd met Meryl Streep en Jeremy Irons."],
      ["Of Love and Shadows", "Isabel Allende", "Roman uit 1984.", "Speelt zich af tegen de achtergrond van politieke onderdrukking in Latijns-Amerika.", "Een van Allendes vroegere romans."],
      ["Eva Luna", "Isabel Allende", "Roman uit 1987.", "Volgt een vrouw die opgroeit tot verhalenverteller.", "Combineert magisch realisme met een coming-of-age-verhaal."],
      ["Paula", "Isabel Allende", "Memoires uit 1994.", "Geschreven tijdens de ziekte van Allendes dochter Paula.", "Combineert persoonlijke rouw met familiegeschiedenis."],
      ["Daughter of Fortune", "Isabel Allende", "Roman uit 1999.", "Speelt zich af tijdens de Californische goldrush van de negentiende eeuw.", "Genomineerd voor de Oprah's Book Club-selectie."],
      ["Portrait in Sepia", "Isabel Allende", "Roman uit 2000, vervolg op Daughter of Fortune.", "Verbindt personages uit Daughter of Fortune met die uit The House of the Spirits.", "Speelt zich af in negentiende-eeuws Chili."],
      ["Island Beneath the Sea", "Isabel Allende", "Roman uit 2009.", "Speelt zich af op Haïti en in New Orleans tijdens de slavernij.", "Gebaseerd op uitgebreid historisch onderzoek."],
      ["The Japanese Lover", "Isabel Allende", "Roman uit 2015.", "Volgt een decennialange, verboden liefde in San Francisco.", "Speelt zich af tegen de achtergrond van de Japanse interneringskampen in de VS."],
      ["A Long Petal of the Sea", "Isabel Allende", "Roman uit 2019.", "Volgt vluchtelingen van de Spaanse Burgeroorlog naar Chili.", "Gebaseerd op een werkelijke reddingsoperatie georganiseerd door dichter Pablo Neruda."],
      ["Violeta", "Isabel Allende", "Roman uit 2022.", "Verteld als brief van een vrouw die honderd jaar Zuid-Amerikaanse geschiedenis meemaakt.", "Een van Allendes recentere romans."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Khaled Hosseini",
    categorieSlug: "fictie",
    omschrijving: "Khaled Hosseini publiceerde tot nu toe drie romans en een kort geïllustreerd verhaal, allemaal verbonden met Afghanistan.",
    scenePrompt: AUTEUR("Khaled Hosseini"),
    items: [
      ["The Kite Runner", "Khaled Hosseini", "Debuutroman van Khaled Hosseini, verschenen in 2003.", "Speelt zich af in Afghanistan, van de jaren zeventig tot na de opkomst van de Taliban.", "In 2007 verfilmd."],
      ["A Thousand Splendid Suns", "Khaled Hosseini", "Roman uit 2007.", "Volgt twee Afghaanse vrouwen over meerdere decennia.", "Werd net als The Kite Runner een internationale bestseller."],
      ["And the Mountains Echoed", "Khaled Hosseini", "Roman uit 2013.", "Volgt meerdere generaties van een Afghaanse familie, verteld vanuit verschillende perspectieven.", "Speelt zich af over een periode van zestig jaar."],
      ["Sea Prayer", "Khaled Hosseini", "Geïllustreerd kort verhaal uit 2018.", "Geschreven als brief van een vader aan zijn zoon tijdens een vluchtelingentocht.", "Geïnspireerd op het vluchtelingenvraagstuk in het Middellandse Zeegebied."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Paulo Coelho",
    categorieSlug: "fictie",
    omschrijving: "Paulo Coelho schrijft sinds de jaren tachtig romans met vaak spirituele en filosofische thema's.",
    scenePrompt: AUTEUR("Paulo Coelho"),
    items: [
      ["The Alchemist", "Paulo Coelho", "Roman uit 1988.", "Volgt een Andalusische herder op zoek naar een verborgen schat.", "Een van de bestverkochte boeken ooit, vertaald in tientallen talen."],
      ["Brida", "Paulo Coelho", "Roman uit 1990.", "Volgt een jonge vrouw op zoek naar spirituele kennis.", "Een van Coelho's vroegere romans."],
      ["The Valkyries", "Paulo Coelho", "Roman uit 1992.", "Gedeeltelijk gebaseerd op Coelho's eigen ervaringen in de Amerikaanse woestijn.", "Combineert autobiografische elementen met fictie."],
      ["By the River Piedra I Sat Down and Wept", "Paulo Coelho", "Roman uit 1994.", "Volgt een vrouw die op zoek gaat naar liefde en spirituele betekenis.", "Een van Coelho's bekendere vroege romans."],
      ["The Fifth Mountain", "Paulo Coelho", "Roman uit 1996.", "Gebaseerd op het bijbelse verhaal van de profeet Elia.", "Combineert religieuze thema's met een avonturenverhaal."],
      ["Veronika Decides to Die", "Paulo Coelho", "Roman uit 1998.", "Behandelt thema's rond zelfmoord en de zin van het leven.", "Deels geïnspireerd op Coelho's eigen verblijf in een psychiatrische instelling als jongvolwassene."],
      ["The Devil and Miss Prym", "Paulo Coelho", "Roman uit 2000.", "Draait om een moreel experiment in een klein dorp.", "Derde deel van Coelho's zogeheten And on the Seventh Day-trilogie."],
      ["Eleven Minutes", "Paulo Coelho", "Roman uit 2003.", "Volgt een Braziliaanse vrouw die in Europa als prostituee werkt.", "Zorgde bij verschijning voor discussie vanwege de expliciete thematiek."],
      ["The Zahir", "Paulo Coelho", "Roman uit 2005.", "Draait om een schrijver die op zoek gaat naar zijn verdwenen vrouw.", "Bevat autobiografische elementen ontleend aan Coelho's eigen leven."],
      ["Aleph", "Paulo Coelho", "Roman uit 2010.", "Gedeeltelijk gebaseerd op een treinreis die Coelho zelf door Rusland maakte.", "Combineert reisverhaal met spirituele reflectie."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Kazuo Ishiguro",
    categorieSlug: "fictie",
    omschrijving: "Kazuo Ishiguro ontving in 2017 de Nobelprijs voor Literatuur. Zijn romans behandelen vaak thema's rond herinnering en identiteit.",
    scenePrompt: AUTEUR("Kazuo Ishiguro"),
    items: [
      ["Never Let Me Go", "Kazuo Ishiguro", "Roman uit 2005.", "Speelt zich af op een school waar leerlingen een verontrustende toekomst wacht.", "In 2010 verfilmd."],
      ["The Remains of the Day", "Kazuo Ishiguro", "Roman uit 1989.", "Volgt een Engelse butler die terugblikt op zijn levenslange dienstbaarheid.", "Won de Booker Prize."],
      ["Klara and the Sun", "Kazuo Ishiguro", "Roman uit 2021.", "Verteld vanuit het perspectief van een kunstmatig intelligente metgezel.", "Ishiguro's eerste roman na het ontvangen van de Nobelprijs."],
      ["An Artist of the Floating World", "Kazuo Ishiguro", "Roman uit 1986.", "Speelt zich af in het naoorlogse Japan.", "Won de Whitbread Book of the Year Award."],
      ["A Pale View of Hills", "Kazuo Ishiguro", "Debuutroman van Kazuo Ishiguro uit 1982.", "Speelt zich deels af in het naoorlogse Nagasaki.", "Introduceerde Ishiguro's kenmerkende, ingehouden verteltoon."],
      ["The Unconsoled", "Kazuo Ishiguro", "Roman uit 1995.", "Speelt zich af in een droomachtige, ongenoemde Europese stad.", "Wijkt qua stijl sterk af van Ishiguro's eerdere, realistischere romans."],
      ["When We Were Orphans", "Kazuo Ishiguro", "Roman uit 2000.", "Speelt zich deels af in het vooroorlogse Shanghai.", "Genomineerd voor de Booker Prize."],
      ["The Buried Giant", "Kazuo Ishiguro", "Roman uit 2015.", "Speelt zich af in een fantasieachtig middeleeuws Engeland.", "Ishiguro's eerste roman na tien jaar zonder nieuw werk."],
      ["Nocturnes", "Kazuo Ishiguro", "Verhalenbundel uit 2009.", "Bevat vijf verhalen rond het thema muziek.", "Ishiguro's enige gepubliceerde verhalenbundel."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van David Baldacci",
    categorieSlug: "thrillers-spanning",
    omschrijving: "David Baldacci schrijft sinds de jaren negentig thrillers, vaak rond politiek en inlichtingendiensten.",
    scenePrompt: AUTEUR("David Baldacci"),
    items: [
      ["Absolute Power", "David Baldacci", "Debuutroman van David Baldacci uit 1996.", "Draait om een inbreker die getuige is van een moord in het Witte Huis.", "In 1997 verfilmd met en geregisseerd door Clint Eastwood."],
      ["Total Control", "David Baldacci", "Roman uit 1997.", "Draait om een vliegtuigcrash met verstrekkende zakelijke gevolgen.", "Een van Baldacci's vroegere thrillers."],
      ["Split Second", "David Baldacci", "Roman uit 2003, eerste boek met agenten King en Maxwell.", "Draait om twee voormalige geheim agenten van de Secret Service.", "Startpunt van een langlopende thrillerreeks."],
      ["The Camel Club", "David Baldacci", "Roman uit 2005.", "Introduceert een groep burgers die overheidscomplotten onderzoekt.", "Startpunt van de Camel Club-reeks."],
      ["Simple Genius", "David Baldacci", "Roman uit 2007, onderdeel van de King en Maxwell-reeks.", "Speelt zich af rond een geheim onderzoekslaboratorium.", "Combineert spionage met een moordmysterie."],
      ["Zero Day", "David Baldacci", "Roman uit 2011, eerste boek met agent John Puller.", "Introduceert een rechercheur van het Amerikaanse leger.", "Startpunt van de John Puller-reeks."],
      ["The Innocent", "David Baldacci", "Roman uit 2012, eerste boek met huurmoordenaar Will Robie.", "Introduceert een huurmoordenaar in dienst van de Amerikaanse overheid.", "Startpunt van de Will Robie-reeks."],
      ["Memory Man", "David Baldacci", "Roman uit 2015, eerste boek met Amos Decker.", "Introduceert een rechercheur met een uitzonderlijk geheugen na een hersenletsel.", "Startpunt van de Amos Decker-reeks."],
      ["The Fix", "David Baldacci", "Roman uit 2017, onderdeel van de Amos Decker-reeks.", "Draait om een schijnbaar willekeurige schietpartij in Washington D.C.", "Bouwt voort op het personage geïntroduceerd in Memory Man."],
      ["One Good Deed", "David Baldacci", "Roman uit 2019.", "Speelt zich af in de nasleep van de Tweede Wereldoorlog.", "Wijkt qua tijdsperiode af van Baldacci's overwegend hedendaagse thrillers."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Lee Child",
    categorieSlug: "thrillers-spanning",
    omschrijving: "Lee Child schreef sinds 1997 de Jack Reacher-reeks, over een rondtrekkende voormalige militaire politieagent.",
    scenePrompt: AUTEUR("Lee Child"),
    items: [
      ["Killing Floor", "Lee Child", "Debuutroman van Lee Child uit 1997.", "Introduceert het personage Jack Reacher.", "Startpunt van een reeks van meer dan twintig boeken."],
      ["Die Trying", "Lee Child", "Roman uit 1998, tweede deel van de Jack Reacher-reeks.", "Draait om een ontvoering waar Reacher toevallig bij betrokken raakt.", "Bouwt de kenmerkende zwerversformule van de reeks verder uit."],
      ["Tripwire", "Lee Child", "Roman uit 1999, onderdeel van de Jack Reacher-reeks.", "Draait om een onderzoek naar Reachers eigen verleden.", "Introduceert personages die in latere delen terugkeren."],
      ["Echo Burning", "Lee Child", "Roman uit 2001, onderdeel van de Jack Reacher-reeks.", "Speelt zich af in Texas.", "Combineert een reddingsverhaal met Reachers kenmerkende zwerftocht."],
      ["Persuader", "Lee Child", "Roman uit 2003, onderdeel van de Jack Reacher-reeks.", "Reacher infiltreert undercover in een criminele organisatie.", "Wordt door fans vaak genoemd als een van de sterkste delen."],
      ["The Enemy", "Lee Child", "Roman uit 2004, onderdeel van de Jack Reacher-reeks.", "Speelt zich af vóór de andere delen, tijdens Reachers legercarrière.", "Geeft achtergrond bij Reachers verleden binnen de militaire politie."],
      ["One Shot", "Lee Child", "Roman uit 2005, onderdeel van de Jack Reacher-reeks.", "Draait om een sluipschutter die mogelijk onschuldig is.", "In 2012 verfilmd als Jack Reacher, met Tom Cruise."],
      ["Gone Tomorrow", "Lee Child", "Roman uit 2009, onderdeel van de Jack Reacher-reeks.", "Speelt zich af in de New Yorkse metro.", "Combineert een terrorismeplot met Reachers kenmerkende speurwerk."],
      ["61 Hours", "Lee Child", "Roman uit 2010, onderdeel van de Jack Reacher-reeks.", "Speelt zich af tijdens een sneeuwstorm in South Dakota.", "Eindigt met een cliffhanger die in het volgende deel wordt opgelost."],
      ["Never Go Back", "Lee Child", "Roman uit 2013, onderdeel van de Jack Reacher-reeks.", "Reacher keert terug naar zijn oude legereenheid.", "In 2016 verfilmd als Jack Reacher: Never Go Back."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van James Patterson",
    categorieSlug: "thrillers-spanning",
    omschrijving: "James Patterson is een van de meest productieve thrillerschrijvers, deels via samenwerkingen met co-auteurs.",
    scenePrompt: AUTEUR("James Patterson"),
    items: [
      ["Along Came a Spider", "James Patterson", "Roman uit 1993.", "Introduceert rechercheur en psycholoog Alex Cross.", "Vormde de basis voor een van Pattersons langstlopende boekenreeksen."],
      ["Kiss the Girls", "James Patterson", "Roman uit 1995, onderdeel van de Alex Cross-reeks.", "In 1997 verfilmd met Morgan Freeman."],
      ["Jack & Jill", "James Patterson", "Roman uit 1996, onderdeel van de Alex Cross-reeks.", "Combineert twee parallelle onderzoeken.", "Een van de vroegere delen uit de Alex Cross-reeks."],
      ["Roses Are Red", "James Patterson", "Roman uit 2000, onderdeel van de Alex Cross-reeks.", "Draait om een reeks zorgvuldig geplande bankovervallen.", "Bevat een bekende cliffhanger aan het einde."],
      ["1st to Die", "James Patterson", "Roman uit 2001, eerste boek van de Women's Murder Club-reeks.", "Introduceert een groep vier professionele vrouwen die samen misdaden onderzoeken.", "Startpunt van een van Pattersons populairste reeksen."],
      ["The Big Bad Wolf", "James Patterson", "Roman uit 2003, onderdeel van de Alex Cross-reeks.", "Draait om een mensenhandelnetwerk.", "Een van de latere delen in de kernreeks."],
      ["Cross", "James Patterson", "Roman uit 2006, onderdeel van de Alex Cross-reeks.", "Behandelt de moord op Cross' eigen vrouw uit het verleden.", "Vormde de losse basis voor de film Alex Cross uit 2012."],
      ["Private", "James Patterson en Maxine Paetro", "Roman uit 2010, geschreven met Maxine Paetro.", "Introduceert een particulier onderzoeksbureau.", "Startpunt van de Private-reeks."],
      ["I, Alex Cross", "James Patterson", "Roman uit 2009, onderdeel van de Alex Cross-reeks.", "Draait om de moord op een familielid van Cross.", "Een van de latere delen in de hoofdreeks."],
      ["The President Is Missing", "James Patterson en Bill Clinton", "Roman uit 2018, geschreven met oud-president Bill Clinton.", "Combineert Pattersons thrillerstijl met Clintons kennis van het presidentschap.", "Stond bij verschijning direct bovenaan internationale bestsellerlijsten."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Ken Follett",
    categorieSlug: "fictie",
    omschrijving: "Ken Follett schrijft zowel spionagethrillers als omvangrijke historische romans.",
    scenePrompt: AUTEUR("Ken Follett"),
    items: [
      ["The Pillars of the Earth", "Ken Follett", "Roman uit 1989.", "Speelt zich af in de twaalfde eeuw rond de bouw van een kathedraal.", "Kreeg meerdere vervolgdelen."],
      ["World Without End", "Ken Follett", "Roman uit 2007, vervolg op The Pillars of the Earth.", "Speelt zich af tweehonderd jaar na het eerste deel.", "Volgt nakomelingen van personages uit het eerste boek."],
      ["Eye of the Needle", "Ken Follett", "Roman uit 1978.", "Follett's doorbraakroman.", "Speelt zich af tijdens de Tweede Wereldoorlog, rond een Duitse spion in Engeland."],
      ["The Key to Rebecca", "Ken Follett", "Roman uit 1980.", "Speelt zich af in Caïro tijdens de Tweede Wereldoorlog.", "Draait om een Duitse spion die berichten verstuurt via een codesysteem gebaseerd op een roman."],
      ["The Man from St. Petersburg", "Ken Follett", "Roman uit 1982.", "Speelt zich af in Londen vlak voor de Eerste Wereldoorlog.", "Combineert spionage met historische politiek."],
      ["Fall of Giants", "Ken Follett", "Roman uit 2010, eerste deel van de Century-trilogie.", "Volgt vijf families door de Eerste Wereldoorlog en de Russische Revolutie.", "Startpunt van een drie generaties omvattende romantrilogie."],
      ["Winter of the World", "Ken Follett", "Roman uit 2012, tweede deel van de Century-trilogie.", "Volgt dezelfde families door de jaren van het interbellum en de Tweede Wereldoorlog.", "Bouwt voort op personages uit Fall of Giants."],
      ["Edge of Eternity", "Ken Follett", "Roman uit 2014, derde deel van de Century-trilogie.", "Volgt de derde generatie van dezelfde families door de Koude Oorlog.", "Sluit de Century-trilogie af."],
      ["A Column of Fire", "Ken Follett", "Roman uit 2017, onderdeel van de Kingsbridge-reeks.", "Speelt zich af tijdens de zestiende-eeuwse godsdienstoorlogen in Europa.", "Derde deel in de reeks die begon met The Pillars of the Earth."],
      ["Never", "Ken Follett", "Roman uit 2021.", "Een hedendaagse politieke thriller over een dreigende wereldwijde crisis.", "Wijkt qua tijdsperiode af van Folletts overwegend historische romans."],
    ],
  },
];

async function main() {
  const { data: maker } = await supabase.from("gebruikers").select("id").eq("gebruikersnaam", "Boekenfun").single();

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
    for (const [titel, auteur, feit1, feit2, feit3] of lijst.items) {
      const naam = `${titel} - ${auteur}`;
      const omschrijving = `${feit1} ${feit2} ${feit3}`;
      let bolProductId = null;
      try {
        bolProductId = await metPoging(() => zoekBolProduct(`${titel} ${auteur}`));
      } catch {
        bolProductId = null;
      }

      try {
        const { error: itemError } = await metPoging(() =>
          supabase.from("items").insert({ lijstje_id: lijstjeRow.id, naam, omschrijving, bol_product_id: bolProductId })
        );
        if (itemError) {
          console.error(`    ✗ Item "${naam}" mislukt: ${itemError.message}`);
          continue;
        }
        gelukt++;
        console.log(`    ✓ ${naam}${bolProductId ? "" : " (geen bol.com match)"}`);
      } catch (e) {
        console.error(`    ✗ Item "${naam}" mislukt na meerdere pogingen: ${e.message}`);
      }
    }

    console.log(`  ✓ ${gelukt}/${lijst.items.length} items toegevoegd`);
  }

  console.log("\nKlaar! Internationale auteurslijstjes toegevoegd.");
}

main();
