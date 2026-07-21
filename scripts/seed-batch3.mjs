// Batch 3: Kinderboeken en Young Adult (20 lijstjes).
// Zelfde format als voorgaande batches.
// Run met: node scripts/seed-batch3.mjs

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

const LIJSTJES = [
  // --- Kinderboeken ---
  {
    titel: "Top 10 Beste Kinderboeken Aller Tijden",
    categorieSlug: "kinderboeken",
    omschrijving: "Kinderboeken die generaties lang gelezen worden. De selectie combineert Nederlandse en internationale klassiekers.",
    scenePrompt: "a whimsical children's book illustration style scene with a cozy treehouse and colorful storybook characters",
    items: [
      ["Pippi Langkous", "Astrid Lindgren", "Kinderboek uit 1945.", "Vertelt over het sterkste meisje ter wereld dat zelfstandig woont.", "Werd vertaald in meer dan zeventig talen."],
      ["Jip en Janneke", "Annie M.G. Schmidt", "Verhalenreeks, oorspronkelijk verschenen tussen 1952 en 1957 in Het Parool.", "Later gebundeld tot boekvorm.", "Illustraties van Fiep Westendorp zijn onlosmakelijk met de reeks verbonden."],
      ["Alice in Wonderland", "Lewis Carroll", "Kinderboek uit 1865.", "Volgt een meisje dat via een konijnenhol in een absurde wereld terechtkomt.", "Bedacht als verhaal voor de dochters van een collega van Carroll."],
      ["Charlie and the Chocolate Factory", "Roald Dahl", "Kinderboek uit 1964.", "Volgt een jongen die een fabriekstour wint bij chocolatier Willy Wonka.", "Werd meermaals verfilmd, onder meer in 1971 en 2005."],
      ["The Very Hungry Caterpillar", "Eric Carle", "Prentenboek uit 1969.", "Volgt een rups die zich een weg eet naar een vlinder.", "Bevat kenmerkende gaatjes in de pagina's."],
      ["Winnie the Pooh", "A.A. Milne", "Kinderboek uit 1926.", "Gebaseerd op de knuffelbeer van Milnes zoon Christopher Robin.", "Werd wereldwijd bekend via de latere Disney-bewerkingen."],
      ["Peter Pan", "J.M. Barrie", "Roman uit 1911, gebaseerd op zijn toneelstuk uit 1904.", "Vertelt over een jongen die weigert volwassen te worden.", "Introduceerde het eiland Nooitgedachtland."],
      ["Pluk van de Petteflet", "Annie M.G. Schmidt", "Kinderboek uit 1971.", "Vertelt over een jongen die met een kraanwagen dieren redt.", "Won de Gouden Griffel."],
      ["Charlotte's Web", "E.B. White", "Kinderboek uit 1952.", "Vertelt over een varken dat wordt gered door een spin.", "Behoort tot de bestverkochte kinderboeken in de Verenigde Staten."],
      ["Nijntje", "Dick Bruna", "Prentenboekreeks, gestart in 1955.", "Getekend in Bruna's kenmerkende stijl met dikke zwarte lijnen.", "Vertaald in meer dan vijftig talen."],
    ],
  },
  {
    titel: "Top 10 Beste Voorleesboeken voor Peuters",
    categorieSlug: "kinderboeken",
    omschrijving: "Prentenboeken geschikt om samen met een peuter te lezen, met herhaling en eenvoudige verhaallijnen.",
    scenePrompt: "a parent and toddler reading a colorful picture book together on a rug, warm cozy home atmosphere",
    items: [
      ["Nijntje", "Dick Bruna", "Prentenboekreeks, gestart in 1955.", "Getekend in Bruna's kenmerkende stijl met dikke zwarte lijnen.", "Speciaal ontworpen om aan te sluiten bij het kijkvermogen van jonge kinderen."],
      ["The Very Hungry Caterpillar", "Eric Carle", "Prentenboek uit 1969.", "Volgt een rups die zich een weg eet naar een vlinder.", "Bevat kenmerkende gaatjes in de pagina's."],
      ["Kikker", "Max Velthuijs", "Prentenboekreeks, gestart in 1989.", "Volgt kikker en zijn vrienden eend, varken en haas.", "Won internationale prijzen, waaronder de Zilveren Penseel."],
      ["Guess How Much I Love You", "Sam McBratney", "Prentenboek uit 1994.", "Vertelt over twee hazen die proberen elkaars liefde te overtreffen.", "Verkocht wereldwijd meer dan dertig miljoen exemplaren."],
      ["Where the Wild Things Are", "Maurice Sendak", "Prentenboek uit 1963.", "Volgt een jongen die naar een eiland vol monsters reist.", "Won in 1964 de Caldecott Medal."],
      ["Brown Bear, Brown Bear, What Do You See?", "Bill Martin Jr.", "Prentenboek uit 1967.", "Gebouwd rond herhalende zinnen en dieren.", "Geïllustreerd door Eric Carle."],
      ["The Gruffalo", "Julia Donaldson", "Prentenboek uit 1999.", "Vertelt over een muis die een verzonnen monster gebruikt om roofdieren af te schrikken.", "Werd in 2009 bewerkt tot een korte animatiefilm."],
      ["Dear Zoo", "Rod Campbell", "Prentenboek uit 1982.", "Een flapjesboek waarin een kind dieren bij de dierentuin bestelt.", "Kenmerkt zich door de opklapbare flappen op elke pagina."],
      ["Goodnight Moon", "Margaret Wise Brown", "Prentenboek uit 1947.", "Een kind neemt afscheid van alle voorwerpen in de slaapkamer.", "Behoort tot de bestverkochte slaapboekjes in de Verenigde Staten."],
      ["Frog and Toad Are Friends", "Arnold Lobel", "Kinderboek uit 1970.", "Volgt de vriendschap tussen een kikker en een pad.", "Won in 1971 een Caldecott Honor."],
    ],
  },
  {
    titel: "Top 10 Beste Kinderboeken vanaf 6 Jaar",
    categorieSlug: "kinderboeken",
    omschrijving: "Boeken voor kinderen die net zelfstandig beginnen te lezen, met korte hoofdstukken en eenvoudige taal.",
    scenePrompt: "a child's colorful backpack next to a stack of easy-reader chapter books, bright cheerful classroom atmosphere",
    items: [
      ["Dolfje Weerwolfje", "Paul van Loon", "Kinderboekenreeks, gestart in 1997.", "Volgt een jongetje dat stiekem een weerwolf is.", "Meerdere delen wonnen de Nederlandse Kinderjury-prijs."],
      ["Winnie de Heks", "Valerie Thomas", "Prentenboekenreeks, gestart in 1987.", "Volgt een heks en haar kat Wilbur.", "Geïllustreerd door Korky Paul."],
      ["Geronimo Stilton", "Elisabetta Dami", "Kinderboekenreeks, gestart in 2000.", "Volgt een muis die hoofdredacteur is van een krant.", "Herkenbaar aan de gekleurde tekstblokken in het boek."],
      ["Madelief", "Guus Kuijer", "Kinderboekenreeks, gestart in de jaren zeventig.", "Volgt het dagelijks leven van een meisje genaamd Madelief.", "Kuijer won in 2012 de Astrid Lindgren Memorial Award."],
      ["Kikker", "Max Velthuijs", "Prentenboekenreeks, gestart in 1989.", "Volgt kikker en zijn vrienden eend, varken en haas.", "Won internationale prijzen, waaronder de Zilveren Penseel."],
      ["Fantastic Mr Fox", "Roald Dahl", "Kinderboek uit 1970.", "Volgt een vos die drie boze boeren te slim af is.", "In 2009 verfilmd door Wes Anderson."],
      ["Room on the Broom", "Julia Donaldson", "Prentenboek uit 2001.", "Vertelt over een heks die steeds meer dieren op haar bezem laat meerijden.", "Geïllustreerd door Axel Scheffler."],
      ["Amelia Bedelia", "Peggy Parish", "Kinderboekenreeks, gestart in 1963.", "Volgt een huishoudster die opdrachten letterlijk opvat.", "Gebouwd rond woordgrappen in de Engelse taal."],
      ["Frindle", "Andrew Clements", "Kinderboek uit 1996.", "Een jongen bedenkt een nieuw woord voor een pen en verspreidt dat op school.", "Werd in de Verenigde Staten veel gebruikt in het basisonderwijs."],
      ["Judy Moody", "Megan McDonald", "Kinderboekenreeks, gestart in 2000.", "Volgt een spraakzaam meisje met wisselende stemmingen.", "Werd in 2011 verfilmd."],
    ],
  },
  {
    titel: "Top 10 Beste Kinderboeken vanaf 8 Jaar",
    categorieSlug: "kinderboeken",
    omschrijving: "Boeken voor kinderen die vlotter lezen en toe zijn aan langere verhalen.",
    scenePrompt: "an open adventure book with a magnifying glass and compass on a wooden desk, playful discovery atmosphere",
    items: [
      ["Charlie and the Chocolate Factory", "Roald Dahl", "Kinderboek uit 1964.", "Volgt een jongen die een fabriekstour wint bij chocolatier Willy Wonka.", "Werd meermaals verfilmd, onder meer in 1971 en 2005."],
      ["Matilda", "Roald Dahl", "Kinderboek uit 1988.", "Volgt een hoogbegaafd meisje met telekinetische krachten.", "In 1996 verfilmd en later bewerkt tot een musical."],
      ["The BFG", "Roald Dahl", "Kinderboek uit 1982.", "Vertelt over een vriendschap tussen een meisje en een goedaardige reus.", "In 2016 verfilmd door Steven Spielberg."],
      ["Diary of a Wimpy Kid", "Jeff Kinney", "Kinderboek uit 2007.", "Verteld als dagboek, met bijbehorende tekeningen.", "Eerste deel van een langlopende reeks."],
      ["Harry Potter and the Philosopher's Stone", "J.K. Rowling", "Roman uit 1997.", "Het eerste deel van de zevendelige Harry Potter-reeks.", "Werd aanvankelijk door twaalf uitgevers afgewezen."],
      ["De Brief voor de Koning", "Tonke Dragt", "Kinderboek uit 1962.", "Volgt een jonge schildknaap op een gevaarlijke queeste.", "Won de Gouden Griffel en werd in 2008 tot beste Nederlandse Griffel aller tijden gekozen."],
      ["Kruistocht in Spijkerbroek", "Thea Beckman", "Kinderboek uit 1973.", "Een jongen reist per ongeluk terug naar de dertiende eeuw.", "Werd in 2006 verfilmd."],
      ["Charlotte's Web", "E.B. White", "Kinderboek uit 1952.", "Vertelt over een varken dat wordt gered door een spin.", "Behoort tot de bestverkochte kinderboeken in de Verenigde Staten."],
      ["The Lion, the Witch and the Wardrobe", "C.S. Lewis", "Kinderboek uit 1950.", "Vier kinderen ontdekken een magische wereld via een kledingkast.", "Eerste gepubliceerde deel van The Chronicles of Narnia."],
      ["The Lightning Thief", "Rick Riordan", "Kinderboek uit 2005.", "Combineert Griekse mythologie met een hedendaagse setting.", "Eerste deel van Percy Jackson & the Olympians."],
    ],
  },
  {
    titel: "Top 10 Beste Kinderboeken vanaf 10 Jaar",
    categorieSlug: "kinderboeken",
    omschrijving: "Boeken voor gevorderde jonge lezers, met langere verhaallijnen en meer diepgang.",
    scenePrompt: "a stack of thicker adventure novels with a flashlight, cozy nighttime reading atmosphere",
    items: [
      ["Harry Potter and the Chamber of Secrets", "J.K. Rowling", "Roman uit 1998.", "Tweede deel van de zevendelige Harry Potter-reeks.", "Introduceert onder meer het personage Dobby."],
      ["Eragon", "Christopher Paolini", "Kinderboek uit 2002.", "Volgt een jongen die een drakenei vindt.", "Paolini was vijftien jaar oud toen hij begon met schrijven."],
      ["Holes", "Louis Sachar", "Kinderboek uit 1998.", "Volgt een jongen die wordt gestraft met het graven van gaten in de woestijn.", "Won zowel de Newbery Medal als de National Book Award."],
      ["Wonder", "R.J. Palacio", "Debuutroman van R.J. Palacio uit 2012.", "Volgt een jongen met een aangezichtsafwijking op zijn eerste schooljaar.", "In 2017 verfilmd."],
      ["The Giver", "Lois Lowry", "Kinderboek uit 1993.", "Speelt zich af in een schijnbaar perfecte, emotieloze samenleving.", "Won de Newbery Medal."],
      ["Artemis Fowl", "Eoin Colfer", "Kinderboek uit 2001.", "Volgt een twaalfjarige criminele genie die de wereld van elfen ontdekt.", "Eerste deel van een achtdelige reeks."],
      ["Frindle", "Andrew Clements", "Kinderboek uit 1996.", "Een jongen bedenkt een nieuw woord voor een pen en verspreidt dat op school.", "Werd in de Verenigde Staten veel gebruikt in het basisonderwijs."],
      ["Because of Winn-Dixie", "Kate DiCamillo", "Debuutroman van Kate DiCamillo uit 2000.", "Volgt een meisje en de hond die ze in een supermarkt vindt.", "Won een Newbery Honor."],
      ["The Secret Garden", "Frances Hodgson Burnett", "Kinderboek uit 1911.", "Volgt een meisje dat een verwaarloosde tuin herontdekt.", "Behoort tot de klassiekers van de Engelse kinderliteratuur."],
      ["Bridge to Terabithia", "Katherine Paterson", "Kinderboek uit 1977.", "Volgt de vriendschap tussen twee kinderen die een fantasiewereld verzinnen.", "Won de Newbery Medal."],
    ],
  },
  {
    titel: "Top 10 Beste Prentenboeken",
    categorieSlug: "kinderboeken",
    omschrijving: "Boeken waarin illustraties minstens zo belangrijk zijn als de tekst, bedoeld om samen te bekijken en voor te lezen.",
    scenePrompt: "colorful illustrated storybook pages spread open with vibrant hand-drawn artwork",
    items: [
      ["Nijntje", "Dick Bruna", "Prentenboekreeks, gestart in 1955.", "Getekend in Bruna's kenmerkende stijl met dikke zwarte lijnen.", "Vertaald in meer dan vijftig talen."],
      ["The Very Hungry Caterpillar", "Eric Carle", "Prentenboek uit 1969.", "Volgt een rups die zich een weg eet naar een vlinder.", "Bevat kenmerkende gaatjes in de pagina's."],
      ["Where the Wild Things Are", "Maurice Sendak", "Prentenboek uit 1963.", "Volgt een jongen die naar een eiland vol monsters reist.", "Won in 1964 de Caldecott Medal."],
      ["The Gruffalo", "Julia Donaldson", "Prentenboek uit 1999.", "Vertelt over een muis die een verzonnen monster gebruikt om roofdieren af te schrikken.", "Werd in 2009 bewerkt tot een korte animatiefilm."],
      ["Guess How Much I Love You", "Sam McBratney", "Prentenboek uit 1994.", "Vertelt over twee hazen die proberen elkaars liefde te overtreffen.", "Verkocht wereldwijd meer dan dertig miljoen exemplaren."],
      ["Goodnight Moon", "Margaret Wise Brown", "Prentenboek uit 1947.", "Een kind neemt afscheid van alle voorwerpen in de slaapkamer.", "Behoort tot de bestverkochte slaapboekjes in de Verenigde Staten."],
      ["Dikkie Dik", "Jet Boeke", "Prentenboekenreeks, gestart in de jaren negentig.", "Volgt een dikke, luie kat en zijn avonturen.", "Bekend van de bijbehorende Nederlandse animatieserie."],
      ["Kikker", "Max Velthuijs", "Prentenboekenreeks, gestart in 1989.", "Volgt kikker en zijn vrienden eend, varken en haas.", "Won internationale prijzen, waaronder de Zilveren Penseel."],
      ["The Snowy Day", "Ezra Jack Keats", "Prentenboek uit 1962.", "Een van de eerste veelgelezen Amerikaanse prentenboeken met een zwarte hoofdpersoon.", "Won in 1963 de Caldecott Medal."],
      ["Press Here", "Hervé Tullet", "Interactief prentenboek uit 2010.", "Nodigt de lezer uit om op de pagina's te drukken en te schudden.", "Werd internationaal vertaald in tientallen talen."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Roald Dahl",
    categorieSlug: "kinderboeken",
    omschrijving: "Roald Dahl schreef tussen de jaren zestig en tachtig meerdere kinderboekenklassiekers, vaak met een donkere ondertoon.",
    scenePrompt: "a whimsical oversized candy factory illustration with colorful pipes and sweets, playful storybook atmosphere",
    items: [
      ["Charlie and the Chocolate Factory", "Roald Dahl", "Kinderboek uit 1964.", "Volgt een jongen die een fabriekstour wint bij chocolatier Willy Wonka.", "Werd meermaals verfilmd, onder meer in 1971 en 2005."],
      ["Matilda", "Roald Dahl", "Kinderboek uit 1988.", "Volgt een hoogbegaafd meisje met telekinetische krachten.", "In 1996 verfilmd en later bewerkt tot een musical."],
      ["The BFG", "Roald Dahl", "Kinderboek uit 1982.", "Vertelt over een vriendschap tussen een meisje en een goedaardige reus.", "In 2016 verfilmd door Steven Spielberg."],
      ["James and the Giant Peach", "Roald Dahl", "Kinderboek uit 1961.", "Volgt een jongen die met reuzeninsecten in een enorme perzik reist.", "Dahls tweede gepubliceerde kinderboek."],
      ["Fantastic Mr Fox", "Roald Dahl", "Kinderboek uit 1970.", "Volgt een vos die drie boze boeren te slim af is.", "In 2009 verfilmd door Wes Anderson."],
      ["The Witches", "Roald Dahl", "Kinderboek uit 1983.", "Volgt een jongen die ontdekt dat echte heksen kinderen haten.", "Won onder meer de Whitbread Award."],
      ["Danny, the Champion of the World", "Roald Dahl", "Kinderboek uit 1975.", "Volgt een jongen en zijn vader, die stropen als hobby heeft.", "Geldt als een van Dahls meer realistische verhalen."],
      ["George's Marvellous Medicine", "Roald Dahl", "Kinderboek uit 1981.", "Een jongen brouwt een magisch drankje voor zijn onaardige oma.", "Bekend om de absurde, overdreven gevolgen van het drankje."],
      ["The Twits", "Roald Dahl", "Kinderboek uit 1980.", "Volgt een smerig, gemeen echtpaar dat elkaar voortdurend plaagt.", "Bekend om de kenmerkende zwarte humor van Dahl."],
      ["Charlie and the Great Glass Elevator", "Roald Dahl", "Kinderboek uit 1972, vervolg op Charlie and the Chocolate Factory.", "Volgt Charlie en Willy Wonka in een vliegende glazen lift.", "Minder bekend dan het eerste deel."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken voor Kinderen die Niet Graag Lezen",
    categorieSlug: "kinderboeken",
    omschrijving: "Boeken met veel humor, tekeningen of een snel tempo, bedoeld om lezen laagdrempelig te maken.",
    scenePrompt: "a funny cartoon-style comic book page with a kid laughing while reading, energetic playful atmosphere",
    items: [
      ["Diary of a Wimpy Kid", "Jeff Kinney", "Kinderboek uit 2007.", "Verteld als dagboek, met bijbehorende tekeningen.", "Eerste deel van een langlopende reeks."],
      ["Captain Underpants", "Dav Pilkey", "Kinderboekenreeks, gestart in 1997.", "Volgt twee jongens die per ongeluk een superheld hypnotiseren.", "Bekend om de stripachtige tekeningen tussen de tekst."],
      ["Dog Man", "Dav Pilkey", "Stripboekenreeks, gestart in 2016.", "Volgt een half hond, half politieagent.", "Een van de best verkochte kinderstripreeksen van de afgelopen jaren."],
      ["Geronimo Stilton", "Elisabetta Dami", "Kinderboekenreeks, gestart in 2000.", "Volgt een muis die hoofdredacteur is van een krant.", "Herkenbaar aan de gekleurde tekstblokken in het boek."],
      ["Big Nate", "Lincoln Peirce", "Kinderboekenreeks, gestart in 2010.", "Combineert korte hoofdstukken met stripachtige tekeningen.", "Gebaseerd op een langlopende krantenstrip van dezelfde auteur."],
      ["The Bad Guys", "Aaron Blabey", "Kinderboekenreeks, gestart in 2015.", "Volgt een groep dieren die als schurken bekendstaan maar goed proberen te doen.", "In 2022 verfilmd als animatiefilm."],
      ["Amelia Bedelia", "Peggy Parish", "Kinderboekenreeks, gestart in 1963.", "Volgt een huishoudster die opdrachten letterlijk opvat.", "Gebouwd rond woordgrappen in de Engelse taal."],
      ["Dolfje Weerwolfje", "Paul van Loon", "Kinderboekenreeks, gestart in 1997.", "Volgt een jongetje dat stiekem een weerwolf is.", "Meerdere delen wonnen de Nederlandse Kinderjury-prijs."],
      ["Matilda", "Roald Dahl", "Kinderboek uit 1988.", "Volgt een hoogbegaafd meisje met telekinetische krachten.", "In 1996 verfilmd en later bewerkt tot een musical."],
      ["Judy Moody", "Megan McDonald", "Kinderboekenreeks, gestart in 2000.", "Volgt een spraakzaam meisje met wisselende stemmingen.", "Werd in 2011 verfilmd."],
    ],
  },
  {
    titel: "Top 10 Beste Makkelijke Leesboeken voor Beginnende Lezers",
    categorieSlug: "kinderboeken",
    omschrijving: "Boeken met korte zinnen en veel herhaling, bedoeld voor kinderen die net zelfstandig leren lezen.",
    scenePrompt: "a child's finger following text in a simple picture book, warm encouraging learning atmosphere",
    items: [
      ["Kikker", "Max Velthuijs", "Prentenboekenreeks, gestart in 1989.", "Volgt kikker en zijn vrienden eend, varken en haas.", "Geschreven in korte, eenvoudige zinnen."],
      ["Nijntje", "Dick Bruna", "Prentenboekreeks, gestart in 1955.", "Getekend in Bruna's kenmerkende stijl met dikke zwarte lijnen.", "Speciaal ontworpen om aan te sluiten bij het kijkvermogen van jonge kinderen."],
      ["Dolfje Weerwolfje", "Paul van Loon", "Kinderboekenreeks, gestart in 1997.", "Ook uitgegeven in speciale, makkelijker leesbare edities.", "Meerdere delen wonnen de Nederlandse Kinderjury-prijs."],
      ["Amelia Bedelia", "Peggy Parish", "Kinderboekenreeks, gestart in 1963.", "Volgt een huishoudster die opdrachten letterlijk opvat.", "Gebouwd rond korte, herkenbare woordgrappen."],
      ["Frog and Toad Are Friends", "Arnold Lobel", "Kinderboek uit 1970.", "Volgt de vriendschap tussen een kikker en een pad.", "Geschreven in korte, eenvoudige hoofdstukken."],
      ["Frindle", "Andrew Clements", "Kinderboek uit 1996.", "Een jongen bedenkt een nieuw woord voor een pen en verspreidt dat op school.", "Geschreven in korte hoofdstukken met eenvoudige taal."],
      ["Judy Moody", "Megan McDonald", "Kinderboekenreeks, gestart in 2000.", "Volgt een spraakzaam meisje met wisselende stemmingen.", "Geschreven in korte hoofdstukken."],
      ["Geronimo Stilton", "Elisabetta Dami", "Kinderboekenreeks, gestart in 2000.", "Volgt een muis die hoofdredacteur is van een krant.", "Herkenbaar aan de gekleurde tekstblokken in het boek."],
      ["Dikkie Dik", "Jet Boeke", "Prentenboekenreeks, gestart in de jaren negentig.", "Volgt een dikke, luie kat en zijn avonturen.", "Bekend van de bijbehorende Nederlandse animatieserie."],
      ["Winnie de Heks", "Valerie Thomas", "Prentenboekenreeks, gestart in 1987.", "Volgt een heks en haar kat Wilbur.", "Geïllustreerd door Korky Paul."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Dieren voor Kinderen",
    categorieSlug: "kinderboeken",
    omschrijving: "Kinderboeken met een dier in de hoofdrol, van prentenboeken tot langere verhalen.",
    scenePrompt: "a friendly illustrated animal character surrounded by forest foliage, warm storybook atmosphere",
    items: [
      ["Charlotte's Web", "E.B. White", "Kinderboek uit 1952.", "Vertelt over een varken dat wordt gered door een spin.", "Behoort tot de bestverkochte kinderboeken in de Verenigde Staten."],
      ["Nijntje", "Dick Bruna", "Prentenboekreeks, gestart in 1955.", "Volgt de avonturen van een klein konijn.", "Vertaald in meer dan vijftig talen."],
      ["Kikker", "Max Velthuijs", "Prentenboekenreeks, gestart in 1989.", "Volgt kikker en zijn vrienden eend, varken en haas.", "Won internationale prijzen, waaronder de Zilveren Penseel."],
      ["The Very Hungry Caterpillar", "Eric Carle", "Prentenboek uit 1969.", "Volgt een rups die zich een weg eet naar een vlinder.", "Bevat kenmerkende gaatjes in de pagina's."],
      ["Black Beauty", "Anna Sewell", "Kinderboek uit 1877.", "Verteld vanuit het perspectief van een paard.", "Een van de eerste romans verteld vanuit dierlijk perspectief."],
      ["The Jungle Book", "Rudyard Kipling", "Verhalenbundel uit 1894.", "Volgt de jongen Mowgli, die opgroeit onder wilde dieren.", "Vormde de basis voor meerdere films."],
      ["Watership Down", "Richard Adams", "Roman uit 1972.", "Volgt een groep konijnen op zoek naar een nieuw thuis.", "Won zowel de Carnegie Medal als de Guardian Prize."],
      ["Winnie the Pooh", "A.A. Milne", "Kinderboek uit 1926.", "Gebaseerd op de knuffelbeer van Milnes zoon Christopher Robin.", "Werd wereldwijd bekend via de latere Disney-bewerkingen."],
      ["Stuart Little", "E.B. White", "Kinderboek uit 1945.", "Volgt een muis die wordt geboren in een menselijk gezin.", "Whites eerste kinderboek."],
      ["Because of Winn-Dixie", "Kate DiCamillo", "Debuutroman van Kate DiCamillo uit 2000.", "Volgt een meisje en de hond die ze in een supermarkt vindt.", "Won een Newbery Honor."],
    ],
  },
  {
    titel: "Top 10 Beste Kinderboeken om Cadeau te Geven",
    categorieSlug: "kinderboeken",
    omschrijving: "Kinderboeken die zich goed lenen als cadeau, van prentenboeken tot avontuurlijke verhalen.",
    scenePrompt: "a beautifully wrapped children's book with colorful ribbon on a bed, gift-giving atmosphere",
    items: [
      ["Charlotte's Web", "E.B. White", "Kinderboek uit 1952.", "Vertelt over een varken dat wordt gered door een spin.", "Behoort tot de bestverkochte kinderboeken in de Verenigde Staten."],
      ["Matilda", "Roald Dahl", "Kinderboek uit 1988.", "Volgt een hoogbegaafd meisje met telekinetische krachten.", "In 1996 verfilmd en later bewerkt tot een musical."],
      ["The Gruffalo", "Julia Donaldson", "Prentenboek uit 1999.", "Vertelt over een muis die een verzonnen monster gebruikt om roofdieren af te schrikken.", "Werd in 2009 bewerkt tot een korte animatiefilm."],
      ["Nijntje", "Dick Bruna", "Prentenboekreeks, gestart in 1955.", "Getekend in Bruna's kenmerkende stijl met dikke zwarte lijnen.", "Vertaald in meer dan vijftig talen."],
      ["Wonder", "R.J. Palacio", "Debuutroman van R.J. Palacio uit 2012.", "Volgt een jongen met een aangezichtsafwijking op zijn eerste schooljaar.", "In 2017 verfilmd."],
      ["Winnie the Pooh", "A.A. Milne", "Kinderboek uit 1926.", "Gebaseerd op de knuffelbeer van Milnes zoon Christopher Robin.", "Werd wereldwijd bekend via de latere Disney-bewerkingen."],
      ["Charlie and the Chocolate Factory", "Roald Dahl", "Kinderboek uit 1964.", "Volgt een jongen die een fabriekstour wint bij chocolatier Willy Wonka.", "Werd meermaals verfilmd, onder meer in 1971 en 2005."],
      ["The Very Hungry Caterpillar", "Eric Carle", "Prentenboek uit 1969.", "Volgt een rups die zich een weg eet naar een vlinder.", "Bevat kenmerkende gaatjes in de pagina's."],
      ["De Brief voor de Koning", "Tonke Dragt", "Kinderboek uit 1962.", "Volgt een jonge schildknaap op een gevaarlijke queeste.", "Won de Gouden Griffel en werd in 2008 tot beste Nederlandse Griffel aller tijden gekozen."],
      ["Dolfje Weerwolfje", "Paul van Loon", "Kinderboekenreeks, gestart in 1997.", "Volgt een jongetje dat stiekem een weerwolf is.", "Meerdere delen wonnen de Nederlandse Kinderjury-prijs."],
    ],
  },
  {
    titel: "Top 10 Beste Nederlandse Kinderboekenschrijvers",
    categorieSlug: "kinderboeken",
    omschrijving: "Nederlandse auteurs die met hun kinderboeken generaties jonge lezers bereikten, van prentenboeken tot avonturenreeksen.",
    scenePrompt: "a bookshelf filled with colorful Dutch children's books in a sunlit reading corner",
    items: [
      ["Jip en Janneke", "Annie M.G. Schmidt", "Verhalenreeks, oorspronkelijk verschenen tussen 1952 en 1957 in Het Parool.", "Schmidt won in 1988 als eerste Nederlandse auteur de Hans Christian Andersen Award.", "Illustraties van Fiep Westendorp zijn onlosmakelijk met de reeks verbonden."],
      ["Dolfje Weerwolfje", "Paul van Loon", "Kinderboekenreeks, gestart in 1997.", "Volgt een jongetje dat stiekem een weerwolf is.", "Meerdere delen wonnen de Nederlandse Kinderjury-prijs."],
      ["De Brief voor de Koning", "Tonke Dragt", "Kinderboek uit 1962.", "Volgt een jonge schildknaap op een gevaarlijke queeste.", "Won de Gouden Griffel en werd in 2008 tot beste Nederlandse Griffel aller tijden gekozen."],
      ["Kruistocht in Spijkerbroek", "Thea Beckman", "Kinderboek uit 1973.", "Een jongen reist per ongeluk terug naar de dertiende eeuw.", "Werd in 2006 verfilmd."],
      ["Madelief", "Guus Kuijer", "Kinderboekenreeks, gestart in de jaren zeventig.", "Volgt het dagelijks leven van een meisje genaamd Madelief.", "Kuijer won in 2012 de Astrid Lindgren Memorial Award."],
      ["Nijntje", "Dick Bruna", "Prentenboekreeks, gestart in 1955.", "Getekend in Bruna's kenmerkende stijl met dikke zwarte lijnen.", "Vertaald in meer dan vijftig talen."],
      ["Kikker", "Max Velthuijs", "Prentenboekenreeks, gestart in 1989.", "Volgt kikker en zijn vrienden eend, varken en haas.", "Velthuijs won internationale prijzen voor zijn oeuvre."],
      ["Minoes", "Annie M.G. Schmidt", "Kinderboek uit 1970.", "Volgt een vrouw die eigenlijk een kat is.", "In 2001 verfilmd."],
      ["Hoe Overleef Ik...?", "Francine Oomen", "Kinderboekenreeks, gestart in 1996.", "Volgt de puberteitservaringen van hoofdpersoon Lena.", "Combineert dagboekvorm met tekeningen."],
      ["Woezel en Pip", "Sanne te Loo", "Prentenboekenreeks, gestart in 2010.", "Volgt de avonturen van twee hondjes.", "Uitgegroeid tot een van de populairste Nederlandse prentenboekseries van de afgelopen jaren."],
    ],
  },
  // --- Young Adult ---
  {
    titel: "Top 10 Beste Young Adult Boeken",
    categorieSlug: "young-adult",
    omschrijving: "Boeken geschreven voor tieners, vaak met een jonge hoofdpersoon en thema's rond opgroeien.",
    scenePrompt: "a teenager's bedroom with fairy lights and a stack of YA novels on the bed, cozy atmosphere",
    items: [
      ["The Hunger Games", "Suzanne Collins", "Roman uit 2008.", "Speelt zich af in een samenleving waar jongeren verplicht tegen elkaar vechten.", "Werd tussen 2012 en 2015 verfilmd in vier delen."],
      ["The Fault in Our Stars", "John Green", "Roman uit 2012.", "Vertelt over twee tieners met kanker die verliefd op elkaar worden.", "In 2014 verfilmd."],
      ["Divergent", "Veronica Roth", "Debuutroman van Veronica Roth uit 2011.", "Speelt zich af in een samenleving verdeeld in vaste karaktergroepen.", "Werd tussen 2014 en 2016 verfilmd."],
      ["The Perks of Being a Wallflower", "Stephen Chbosky", "Debuutroman van Stephen Chbosky uit 1999.", "Verteld in briefvorm door een introverte middelbare scholier.", "In 2012 verfilmd, geregisseerd door de auteur zelf."],
      ["Speak", "Laurie Halse Anderson", "Debuutroman van Laurie Halse Anderson uit 1999.", "Volgt een meisje dat na een traumatische ervaring stopt met praten.", "Won onder meer een Printz Honor."],
      ["The Hate U Give", "Angie Thomas", "Debuutroman van Angie Thomas uit 2017.", "Behandelt politiegeweld vanuit het perspectief van een zestienjarige.", "In 2018 verfilmd."],
      ["Eleanor & Park", "Rainbow Rowell", "Roman van Rainbow Rowell uit 2013.", "Volgt twee buitenbeentjes die verliefd op elkaar worden.", "Speelt zich af in de jaren tachtig."],
      ["Six of Crows", "Leigh Bardugo", "Roman van Leigh Bardugo uit 2015.", "Volgt zes criminelen die samen een onmogelijke overval plannen.", "Speelt zich af in hetzelfde universum als Bardugo's Grishaverse."],
      ["Twilight", "Stephenie Meyer", "Debuutroman van Stephenie Meyer uit 2005.", "Vertelt over de relatie tussen tienermeisje Bella Swan en de vampier Edward Cullen.", "Kreeg drie vervolgdelen en werd verfilmd in vijf delen."],
      ["The Giver", "Lois Lowry", "Roman uit 1993.", "Speelt zich af in een schijnbaar perfecte, emotieloze samenleving.", "Won de Newbery Medal."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken zoals Hunger Games",
    categorieSlug: "young-adult",
    omschrijving: "Dystopische young-adultboeken met een jonge hoofdpersoon die opkomt tegen een onderdrukkend systeem.",
    scenePrompt: "a lone teenage silhouette standing against a dark dystopian skyline, dramatic YA atmosphere",
    items: [
      ["Divergent", "Veronica Roth", "Debuutroman van Veronica Roth uit 2011.", "Speelt zich af in een samenleving verdeeld in vaste karaktergroepen.", "Werd tussen 2014 en 2016 verfilmd."],
      ["The Maze Runner", "James Dashner", "Roman uit 2009.", "Volgt een jongen die wakker wordt in een gevaarlijk doolhof zonder herinneringen.", "In 2014 verfilmd."],
      ["Legend", "Marie Lu", "Debuutroman van Marie Lu uit 2011.", "Speelt zich af in een verdeelde toekomstige Verenigde Staten.", "Eerste deel van een trilogie."],
      ["The Selection", "Kiera Cass", "Debuutroman van Kiera Cass uit 2012.", "Combineert een dystopische wereld met een competitie om een prins te huwen.", "Eerste deel van een langlopende reeks."],
      ["Red Queen", "Victoria Aveyard", "Debuutroman van Victoria Aveyard uit 2015.", "Speelt zich af in een wereld verdeeld op basis van bloedkleur.", "Stond bij verschijning direct op de bestsellerlijst van The New York Times."],
      ["Shatter Me", "Tahereh Mafi", "Debuutroman van Tahereh Mafi uit 2011.", "Volgt een meisje wier aanraking dodelijk is.", "Bekend om de fragmentarische schrijfstijl."],
      ["Uglies", "Scott Westerfeld", "Roman uit 2005.", "Speelt zich af in een samenleving waar iedereen op zestienjarige leeftijd verplicht mooi wordt gemaakt.", "Eerste deel van een vierdelige reeks."],
      ["Matched", "Ally Condie", "Debuutroman van Ally Condie uit 2010.", "Speelt zich af in een samenleving waar de staat elke levenskeuze bepaalt, inclusief partnerkeuze.", "Eerste deel van een trilogie."],
      ["The Giver", "Lois Lowry", "Roman uit 1993.", "Speelt zich af in een schijnbaar perfecte, emotieloze samenleving.", "Won de Newbery Medal."],
      ["Scythe", "Neal Shusterman", "Roman uit 2016.", "Speelt zich af in een toekomst zonder ziekte of dood, waar geselecteerde personen de bevolking moeten reguleren.", "Won onder meer de Michael L. Printz Honor."],
    ],
  },
  {
    titel: "Top 10 Beste YA Fantasy Boeken",
    categorieSlug: "young-adult",
    omschrijving: "Fantasyboeken geschreven voor een jongvolwassen publiek, met wereldopbouw en magie als kernelementen.",
    scenePrompt: "a teenage protagonist silhouette holding a glowing magical object in an enchanted forest",
    items: [
      ["Six of Crows", "Leigh Bardugo", "Roman van Leigh Bardugo uit 2015.", "Volgt zes criminelen die samen een onmogelijke overval plannen.", "Speelt zich af in hetzelfde universum als Bardugo's Grishaverse."],
      ["A Court of Thorns and Roses", "Sarah J. Maas", "Roman van Sarah J. Maas uit 2015.", "Combineert een sprookjesachtige setting met een feeënwereld.", "Eerste deel van een populaire reeks."],
      ["Throne of Glass", "Sarah J. Maas", "Debuutroman van Sarah J. Maas uit 2012.", "Volgt een getrainde huurmoordenares die meedoet aan een toernooi.", "Eerste deel van een achtdelige reeks."],
      ["The Cruel Prince", "Holly Black", "Roman van Holly Black uit 2018.", "Speelt zich af aan een feeënhof waarin een sterfelijk meisje moet overleven.", "Eerste deel van de Folk of the Air-trilogie."],
      ["Shadow and Bone", "Leigh Bardugo", "Debuutroman van Leigh Bardugo uit 2012.", "Introduceert het Grishaverse, met magiegebruikers genaamd Grisha.", "Werd in 2021 bewerkt tot een Netflix-serie."],
      ["The Lightning Thief", "Rick Riordan", "Roman uit 2005.", "Combineert Griekse mythologie met een hedendaagse setting.", "Eerste deel van Percy Jackson & the Olympians."],
      ["Eragon", "Christopher Paolini", "Debuutroman van Christopher Paolini uit 2002.", "Volgt een jongen die een drakenei vindt.", "Paolini was vijftien jaar oud toen hij begon met schrijven."],
      ["An Ember in the Ashes", "Sabaa Tahir", "Debuutroman van Sabaa Tahir uit 2015.", "Speelt zich af in een wereld geïnspireerd op het oude Rome.", "Eerste deel van een vierdelige reeks."],
      ["Children of Blood and Bone", "Tomi Adeyemi", "Debuutroman van Tomi Adeyemi uit 2018.", "Geïnspireerd op West-Afrikaanse mythologie en cultuur.", "Stond bij verschijning direct bovenaan de bestsellerlijst van The New York Times."],
      ["The Night Circus", "Erin Morgenstern", "Debuutroman van Erin Morgenstern uit 2011.", "Speelt zich af rond een mysterieus circus dat alleen 's nachts open is.", "Werd geprezen om de sfeervolle wereldopbouw."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken voor Tieners",
    categorieSlug: "young-adult",
    omschrijving: "Toegankelijke young-adultboeken over herkenbare tienerthema's, van school tot eerste relaties.",
    scenePrompt: "a school locker hallway with a book peeking out of an open backpack, everyday teen atmosphere",
    items: [
      ["The Perks of Being a Wallflower", "Stephen Chbosky", "Debuutroman van Stephen Chbosky uit 1999.", "Verteld in briefvorm door een introverte middelbare scholier.", "In 2012 verfilmd, geregisseerd door de auteur zelf."],
      ["The Fault in Our Stars", "John Green", "Roman uit 2012.", "Vertelt over twee tieners met kanker die verliefd op elkaar worden.", "In 2014 verfilmd."],
      ["Speak", "Laurie Halse Anderson", "Debuutroman van Laurie Halse Anderson uit 1999.", "Volgt een meisje dat na een traumatische ervaring stopt met praten.", "Won onder meer een Printz Honor."],
      ["Wonder", "R.J. Palacio", "Debuutroman van R.J. Palacio uit 2012.", "Volgt een jongen met een aangezichtsafwijking op zijn eerste schooljaar.", "In 2017 verfilmd."],
      ["The Hate U Give", "Angie Thomas", "Debuutroman van Angie Thomas uit 2017.", "Behandelt politiegeweld vanuit het perspectief van een zestienjarige.", "In 2018 verfilmd."],
      ["Eleanor & Park", "Rainbow Rowell", "Roman van Rainbow Rowell uit 2013.", "Volgt twee buitenbeentjes die verliefd op elkaar worden.", "Speelt zich af in de jaren tachtig."],
      ["Looking for Alaska", "John Green", "Debuutroman van John Green uit 2005.", "Speelt zich af op een kostschool en behandelt verlies en rouw.", "Won de Michael L. Printz Award."],
      ["Simon vs. the Homo Sapiens Agenda", "Becky Albertalli", "Debuutroman van Becky Albertalli uit 2015.", "Volgt een tiener die anoniem via e-mail contact heeft met een klasgenoot.", "In 2018 verfilmd als Love, Simon."],
      ["Thirteen Reasons Why", "Jay Asher", "Debuutroman van Jay Asher uit 2007.", "Verteld via cassettebandjes die een overleden tienermeisje achterliet.", "In 2017 bewerkt tot een televisieserie."],
      ["To All the Boys I've Loved Before", "Jenny Han", "Roman van Jenny Han uit 2014.", "Vijf geheime liefdesbrieven van een meisje worden per ongeluk verstuurd.", "In 2018 verfilmd voor Netflix."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Eerste Liefde",
    categorieSlug: "young-adult",
    omschrijving: "Young-adultromans waarin een eerste verliefdheid of relatie centraal staat.",
    scenePrompt: "two teenagers' hands almost touching over an open notebook, soft warm first-love atmosphere",
    items: [
      ["To All the Boys I've Loved Before", "Jenny Han", "Roman van Jenny Han uit 2014.", "Vijf geheime liefdesbrieven van een meisje worden per ongeluk verstuurd.", "In 2018 verfilmd voor Netflix."],
      ["Eleanor & Park", "Rainbow Rowell", "Roman van Rainbow Rowell uit 2013.", "Volgt twee buitenbeentjes die verliefd op elkaar worden.", "Speelt zich af in de jaren tachtig."],
      ["Anna and the French Kiss", "Stephanie Perkins", "Roman van Stephanie Perkins uit 2010.", "Speelt zich af op een Amerikaanse school in Parijs.", "Eerste deel van een losjes verbonden trilogie."],
      ["The Sun Is Also a Star", "Nicola Yoon", "Roman van Nicola Yoon uit 2016.", "Volgt twee tieners die op één dag in New York verliefd worden.", "In 2019 verfilmd."],
      ["Simon vs. the Homo Sapiens Agenda", "Becky Albertalli", "Debuutroman van Becky Albertalli uit 2015.", "Volgt een tiener die anoniem via e-mail contact heeft met een klasgenoot.", "In 2018 verfilmd als Love, Simon."],
      ["Twilight", "Stephenie Meyer", "Debuutroman van Stephenie Meyer uit 2005.", "Vertelt over de relatie tussen tienermeisje Bella Swan en de vampier Edward Cullen.", "Kreeg drie vervolgdelen en werd verfilmd in vijf delen."],
      ["The Fault in Our Stars", "John Green", "Roman uit 2012.", "Vertelt over twee tieners met kanker die verliefd op elkaar worden.", "In 2014 verfilmd."],
      ["Red White & Royal Blue", "Casey McQuiston", "Debuutroman van Casey McQuiston uit 2019.", "Volgt de zoon van de Amerikaanse president en een Britse prins.", "Combineert politiek met een romcom-toon."],
      ["P.S. I Still Love You", "Jenny Han", "Roman van Jenny Han uit 2015, vervolg op To All the Boys I've Loved Before.", "Zet het verhaal van Lara Jean voort.", "In 2020 verfilmd voor Netflix."],
      ["Fangirl", "Rainbow Rowell", "Roman van Rainbow Rowell uit 2013.", "Volgt een introverte studente die fanfictie schrijft.", "Speelt zich af tijdens het eerste studiejaar van de hoofdpersoon."],
    ],
  },
  {
    titel: "Top 10 Beste Coming-of-age Boeken",
    categorieSlug: "young-adult",
    omschrijving: "Boeken die de overgang van jeugd naar volwassenheid als centraal thema hebben.",
    scenePrompt: "a teenager looking out of a train window at a passing landscape, reflective coming-of-age atmosphere",
    items: [
      ["The Perks of Being a Wallflower", "Stephen Chbosky", "Debuutroman van Stephen Chbosky uit 1999.", "Verteld in briefvorm door een introverte middelbare scholier.", "In 2012 verfilmd, geregisseerd door de auteur zelf."],
      ["The Catcher in the Rye", "J.D. Salinger", "Roman uit 1951.", "Volgt een tiener die na van school gestuurd te zijn door New York zwerft.", "Behoort tot de meest besproken Amerikaanse romans van de twintigste eeuw."],
      ["Speak", "Laurie Halse Anderson", "Debuutroman van Laurie Halse Anderson uit 1999.", "Volgt een meisje dat na een traumatische ervaring stopt met praten.", "Won onder meer een Printz Honor."],
      ["To Kill a Mockingbird", "Harper Lee", "Roman uit 1960.", "Speelt zich af in het zuiden van de Verenigde Staten en behandelt racisme en onrecht.", "Won in 1961 de Pulitzerprijs."],
      ["Looking for Alaska", "John Green", "Debuutroman van John Green uit 2005.", "Speelt zich af op een kostschool en behandelt verlies en rouw.", "Won de Michael L. Printz Award."],
      ["The Book Thief", "Markus Zusak", "Roman uit 2005.", "Speelt zich af in Duitsland tijdens de Tweede Wereldoorlog.", "Verteld vanuit het perspectief van de Dood."],
      ["Are You There God? It's Me, Margaret", "Judy Blume", "Roman uit 1970.", "Behandelt puberteit en religieuze twijfel bij een elfjarig meisje.", "Behoort tot de meest herdrukte jeugdboeken in de Verenigde Staten."],
      ["Eleanor & Park", "Rainbow Rowell", "Roman van Rainbow Rowell uit 2013.", "Volgt twee buitenbeentjes die verliefd op elkaar worden.", "Speelt zich af in de jaren tachtig."],
      ["Holes", "Louis Sachar", "Kinderboek uit 1998.", "Volgt een jongen die wordt gestraft met het graven van gaten in de woestijn.", "Won zowel de Newbery Medal als de National Book Award."],
      ["The Outsiders", "S.E. Hinton", "Roman uit 1967.", "Hinton schreef het boek toen ze zelf nog tiener was.", "Behandelt klassenverschillen tussen twee rivaliserende jongerengroepen."],
    ],
  },
  {
    titel: "Top 10 Beste BookTok Boeken",
    categorieSlug: "young-adult",
    omschrijving: "Boeken die via het platform TikTok een grote nieuwe lezersgroep bereikten, ook jaren na de oorspronkelijke publicatie.",
    scenePrompt: "a smartphone showing a video app next to a stack of popular paperback novels, modern trendy atmosphere",
    items: [
      ["It Ends with Us", "Colleen Hoover", "Roman uit 2016.", "Behandelt onder meer het onderwerp huiselijk geweld.", "In 2024 verfilmd met Blake Lively."],
      ["The Seven Husbands of Evelyn Hugo", "Taylor Jenkins Reid", "Roman uit 2017.", "Vertelt het levensverhaal van een fictieve Hollywoodster.", "Werd mede populair dankzij het platform TikTok."],
      ["Fourth Wing", "Rebecca Yarros", "Roman uit 2023.", "Speelt zich af op een academie waar cadetten worden gekoppeld aan draken.", "Werd mede populair via het platform TikTok."],
      ["Verity", "Colleen Hoover", "Roman uit 2018.", "Een schrijfster ontdekt het manuscript van een collega met verontrustende bekentenissen.", "Werd mede populair via het platform TikTok."],
      ["A Court of Thorns and Roses", "Sarah J. Maas", "Roman van Sarah J. Maas uit 2015.", "Combineert een sprookjesachtige setting met een feeënwereld.", "Kreeg via TikTok jaren na verschijning een nieuwe golf populariteit."],
      ["They Both Die at the End", "Adam Silvera", "Roman van Adam Silvera uit 2017.", "Speelt zich af in een wereld waar mensen vooraf weten op welke dag ze sterven.", "Werd via TikTok jaren na verschijning alsnog een bestseller."],
      ["The Song of Achilles", "Madeline Miller", "Debuutroman van Madeline Miller uit 2011.", "Herschrijft de Griekse mythologie rond de held Achilles.", "Won in 2012 de Orange Prize for Fiction."],
      ["Icebreaker", "Hannah Grace", "Roman van Hannah Grace uit 2022.", "Speelt zich af rond universitair ijshockey en kunstschaatsen.", "Werd populair via het platform TikTok."],
      ["Powerless", "Lauren Roberts", "Debuutroman van Lauren Roberts uit 2023.", "Speelt zich af in een wereld waar mensen zonder bovennatuurlijke krachten worden vervolgd.", "Werd oorspronkelijk zelf gepubliceerd voordat een uitgeverij het overnam."],
      ["The Cruel Prince", "Holly Black", "Roman van Holly Black uit 2018.", "Speelt zich af aan een feeënhof waarin een sterfelijk meisje moet overleven.", "Eerste deel van de Folk of the Air-trilogie."],
    ],
  },
  {
    titel: "Top 10 Beste Young Adult Romans",
    categorieSlug: "young-adult",
    omschrijving: "Romantische young-adultboeken met herkenbare personages en luchtige verhaallijnen.",
    scenePrompt: "a pastel colored notebook with a pressed flower next to a young adult paperback novel",
    items: [
      ["To All the Boys I've Loved Before", "Jenny Han", "Roman van Jenny Han uit 2014.", "Vijf geheime liefdesbrieven van een meisje worden per ongeluk verstuurd.", "In 2018 verfilmd voor Netflix."],
      ["Fangirl", "Rainbow Rowell", "Roman van Rainbow Rowell uit 2013.", "Volgt een introverte studente die fanfictie schrijft.", "Speelt zich af tijdens het eerste studiejaar van de hoofdpersoon."],
      ["Eleanor & Park", "Rainbow Rowell", "Roman van Rainbow Rowell uit 2013.", "Volgt twee buitenbeentjes die verliefd op elkaar worden.", "Speelt zich af in de jaren tachtig."],
      ["Anna and the French Kiss", "Stephanie Perkins", "Roman van Stephanie Perkins uit 2010.", "Speelt zich af op een Amerikaanse school in Parijs.", "Eerste deel van een losjes verbonden trilogie."],
      ["The Sun Is Also a Star", "Nicola Yoon", "Roman van Nicola Yoon uit 2016.", "Volgt twee tieners die op één dag in New York verliefd worden.", "In 2019 verfilmd."],
      ["P.S. I Still Love You", "Jenny Han", "Roman van Jenny Han uit 2015, vervolg op To All the Boys I've Loved Before.", "Zet het verhaal van Lara Jean voort.", "In 2020 verfilmd voor Netflix."],
      ["Red White & Royal Blue", "Casey McQuiston", "Debuutroman van Casey McQuiston uit 2019.", "Volgt de zoon van de Amerikaanse president en een Britse prins.", "Combineert politiek met een romcom-toon."],
      ["Simon vs. the Homo Sapiens Agenda", "Becky Albertalli", "Debuutroman van Becky Albertalli uit 2015.", "Volgt een tiener die anoniem via e-mail contact heeft met een klasgenoot.", "In 2018 verfilmd als Love, Simon."],
      ["The Fault in Our Stars", "John Green", "Roman uit 2012.", "Vertelt over twee tieners met kanker die verliefd op elkaar worden.", "In 2014 verfilmd."],
      ["Twilight", "Stephenie Meyer", "Debuutroman van Stephenie Meyer uit 2005.", "Vertelt over de relatie tussen tienermeisje Bella Swan en de vampier Edward Cullen.", "Kreeg drie vervolgdelen en werd verfilmd in vijf delen."],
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

  console.log("\nKlaar! Batch 3 (Kinderboeken, Young Adult) toegevoegd.");
}

main();
