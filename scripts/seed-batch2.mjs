// Batch 2: rest van Thrillers & Spanning, Fantasy & Sci-fi, Romans (26 lijstjes).
// Zelfde format als batch 1: itemnaam "Titel - Auteur", omschrijving 3 korte
// feitelijke zinnen, geen je/wij, geen em-dash, geen hypewoorden.
// Run met: node scripts/seed-batch2.mjs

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

// items: [titel, auteur, feit1, feit2, feit3]
const LIJSTJES = [
  // --- Thrillers & Spanning (rest) ---
  {
    titel: "Top 10 Spannendste Boeken Ooit Geschreven",
    categorieSlug: "thrillers-spanning",
    omschrijving: "Boeken die lezers tot diep in de nacht laten doorlezen. De selectie beslaat meerdere decennia binnen het thrillergenre.",
    scenePrompt: "a single lit lamp beside an open thriller novel on a nightstand at midnight, tense atmosphere",
    items: [
      ["The Girl on the Train", "Paula Hawkins", "Roman uit 2015.", "Verteld vanuit drie verschillende vrouwelijke perspectieven.", "Werd in 2016 verfilmd met Emily Blunt."],
      ["Shutter Island", "Dennis Lehane", "Roman uit 2003.", "Speelt zich af op een afgelegen eiland met een psychiatrische inrichting.", "In 2010 verfilmd door Martin Scorsese met Leonardo DiCaprio."],
      ["The Firm", "John Grisham", "Roman uit 1991.", "Volgt een jonge advocaat die ontdekt dat zijn nieuwe werkgever banden heeft met de maffia.", "Verfilmd in 1993 met Tom Cruise."],
      ["Along Came a Spider", "James Patterson", "Roman uit 1993.", "Introduceert rechercheur en psycholoog Alex Cross.", "Vormde de basis voor een van Pattersons langstlopende boekenreeksen."],
      ["The Hunt for Red October", "Tom Clancy", "Roman uit 1984, het debuut van Clancy.", "Draait om een Sovjet-onderzeeër die overloopt naar de Verenigde Staten.", "In 1990 verfilmd met Sean Connery."],
      ["Red Dragon", "Thomas Harris", "Roman uit 1981.", "Introduceert de psychiater en seriemoordenaar Hannibal Lecter.", "Speelt zich chronologisch af vóór The Silence of the Lambs."],
      ["Presumed Innocent", "Scott Turow", "Roman uit 1987.", "Volgt een aanklager die zelf verdachte wordt in een moordzaak.", "Verfilmd in 1990 met Harrison Ford."],
      ["Before I Go to Sleep", "S.J. Watson", "Debuutroman van S.J. Watson uit 2011.", "Gaat over een vrouw die door geheugenverlies elke ochtend opnieuw begint.", "Werd in 2014 verfilmd met Nicole Kidman."],
      ["In the Woods", "Tana French", "Debuutroman van Tana French uit 2007.", "Speelt zich af in Ierland rond een onopgeloste kindermoord uit het verleden.", "Won onder meer de Edgar Award voor beste debuutroman."],
      ["The Woman in the Window", "A.J. Finn", "Debuutroman van A.J. Finn uit 2018.", "Volgt een agorafobische vrouw die denkt een misdrijf te hebben gezien bij de buren.", "Werd in 2021 verfilmd met Amy Adams."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Stephen King",
    categorieSlug: "thrillers-spanning",
    omschrijving: "Stephen King publiceert al sinds de jaren zeventig. Deze selectie geeft een overzicht van zijn bekendste werk.",
    scenePrompt: "a creepy small town street at dusk with fog rolling in, ominous horror atmosphere",
    items: [
      ["It", "Stephen King", "Roman uit 1986.", "Volgt een groep vrienden die als kind en als volwassene een kwaadaardige entiteit bestrijden.", "In 2017 en 2019 verfilmd in twee delen."],
      ["Carrie", "Stephen King", "Debuutroman van Stephen King uit 1974.", "Gaat over een gepeste tienermeisje met telekinetische krachten.", "In 1976 verfilmd door Brian De Palma."],
      ["The Stand", "Stephen King", "Roman uit 1978.", "Beschrijft de nasleep van een dodelijke pandemie die het grootste deel van de wereldbevolking uitroeit.", "Werd meerdere keren bewerkt tot televisieserie."],
      ["Pet Sematary", "Stephen King", "Roman uit 1983.", "Draait om een begraafplaats die dode dieren en mensen tot leven kan wekken.", "Werd zowel in 1989 als in 2019 verfilmd."],
      ["The Green Mile", "Stephen King", "Roman uit 1996, oorspronkelijk in zes delen uitgegeven.", "Speelt zich af op de dodengang van een gevangenis in de jaren dertig.", "In 1999 verfilmd met Tom Hanks."],
      ["11/22/63", "Stephen King", "Roman uit 2011.", "Volgt een leraar die via een tijdportaal probeert de moord op John F. Kennedy te voorkomen.", "Werd in 2016 bewerkt tot een miniserie."],
      ["Salem's Lot", "Stephen King", "Roman uit 1975.", "Vertelt over een kleine Amerikaanse stad die wordt overgenomen door vampiers.", "Kings tweede gepubliceerde roman."],
      ["Different Seasons", "Stephen King", "Verhalenbundel uit 1982 met vier novelles.", "Bevat de novelle Rita Hayworth and Shawshank Redemption.", "Die novelle vormde de basis voor de film The Shawshank Redemption uit 1994."],
      ["Doctor Sleep", "Stephen King", "Roman uit 2013.", "Vervolg op The Shining, decennia later gesitueerd.", "Volgt de volwassen Danny Torrance uit het eerste boek."],
      ["Under the Dome", "Stephen King", "Roman uit 2009.", "Beschrijft een stad die plotseling wordt afgesloten door een onzichtbare koepel.", "Werd in 2013 bewerkt tot een televisieserie."],
    ],
  },
  {
    titel: "Top 10 Beste Detectiveromans",
    categorieSlug: "thrillers-spanning",
    omschrijving: "Boeken met een speurder in de hoofdrol, van de negentiende eeuw tot nu. Het genre legde de basis voor veel latere thrillers.",
    scenePrompt: "a detective's desk with a magnifying glass, pipe and case file under a desk lamp, noir atmosphere",
    items: [
      ["The Hound of the Baskervilles", "Arthur Conan Doyle", "Roman uit 1902.", "Een van de bekendste avonturen van Sherlock Holmes en dokter Watson.", "Speelt zich grotendeels af op de Engelse heide van Dartmoor."],
      ["Murder on the Orient Express", "Agatha Christie", "Roman uit 1934.", "Speurder Hercule Poirot lost een moord op tijdens een treinreis.", "Werd meermaals verfilmd, onder meer in 1974 en 2017."],
      ["The Big Sleep", "Raymond Chandler", "Roman uit 1939, het debuut van privédetective Philip Marlowe.", "Speelt zich af in het door corruptie doortrokken Los Angeles.", "Vormde de basis voor de gelijknamige film uit 1946."],
      ["The Maltese Falcon", "Dashiell Hammett", "Roman uit 1930.", "Introduceert privédetective Sam Spade.", "Verfilmd in 1941 met Humphrey Bogart."],
      ["The No. 1 Ladies' Detective Agency", "Alexander McCall Smith", "Roman uit 1998.", "Speelt zich af in Botswana rond de eerste vrouwelijke privédetective van het land.", "Vormde de start van een langlopende boekenreeks."],
      ["The Cuckoo's Calling", "Robert Galbraith", "Roman uit 2013, gepubliceerd onder het pseudoniem van J.K. Rowling.", "Introduceert privédetective Cormoran Strike.", "Rowlings auteurschap kwam pas na publicatie aan het licht."],
      ["A Study in Scarlet", "Arthur Conan Doyle", "Roman uit 1887.", "Het eerste boek waarin Sherlock Holmes en dokter Watson elkaar ontmoeten.", "Introduceerde de latere iconische speurdersduo."],
      ["The ABC Murders", "Agatha Christie", "Roman uit 1936.", "Hercule Poirot jaagt op een moordenaar die slachtoffers kiest op alfabetische volgorde.", "Geldt als een van Christies meest geprezen plots."],
      ["Postmortem", "Patricia Cornwell", "Debuutroman van Patricia Cornwell uit 1990.", "Introduceert patholoog-anatoom Kay Scarpetta.", "Won onder meer de Edgar Award voor beste debuutroman."],
      ["Devil in a Blue Dress", "Walter Mosley", "Roman uit 1990.", "Introduceert privédetective Easy Rawlins in het naoorlogse Los Angeles.", "In 1995 verfilmd met Denzel Washington."],
    ],
  },
  {
    titel: "Top 10 Beste Psychologische Thrillers",
    categorieSlug: "thrillers-spanning",
    omschrijving: "Thrillers die de nadruk leggen op de geest van personages in plaats van op actie. Onbetrouwbare vertellers komen veel voor in het genre.",
    scenePrompt: "a cracked mirror reflecting a dim room, psychological tension atmosphere, cold blue tones",
    items: [
      ["We Need to Talk About Kevin", "Lionel Shriver", "Roman uit 2003.", "Vertelt in briefvorm over een moeder wiens zoon een schietpartij op school pleegt.", "Won in 2005 de Orange Prize for Fiction."],
      ["The Silent Patient", "Alex Michaelides", "Debuutroman van Alex Michaelides uit 2019.", "Gaat over een vrouw die stopt met praten nadat ze haar man heeft doodgeschoten.", "Stond direct bovenaan de bestsellerlijst van The New York Times."],
      ["Verity", "Colleen Hoover", "Roman uit 2018.", "Een schrijfster ontdekt het manuscript van een collega met verontrustende bekentenissen.", "Werd mede populair via het platform TikTok."],
      ["You", "Caroline Kepnes", "Roman van Caroline Kepnes uit 2014.", "Verteld vanuit het perspectief van een obsessieve stalker.", "Werd in 2018 bewerkt tot een televisieserie."],
      ["Behind Closed Doors", "B.A. Paris", "Debuutroman van B.A. Paris uit 2016.", "Gaat over een ogenschijnlijk perfect huwelijk met een duister geheim.", "Stond wekenlang op de Sunday Times-bestsellerlijst."],
      ["The Kind Worth Killing", "Peter Swanson", "Roman van Peter Swanson uit 2015.", "Twee vreemden bespreken op een vliegveld een mogelijke moord.", "Won de Ian Fleming Steel Dagger voor beste thriller."],
      ["Sharp Objects", "Gillian Flynn", "Debuutroman van Gillian Flynn uit 2006.", "Volgt een journaliste die terugkeert naar haar geboortestad om een moordzaak te onderzoeken.", "Werd in 2018 bewerkt tot een televisieserie met Amy Adams."],
      ["Apple Tree Yard", "Louise Doughty", "Roman van Louise Doughty uit 2013.", "Een wetenschapper begint een affaire die uitmondt in een rechtszaak.", "Werd in 2017 bewerkt tot een televisieserie."],
      ["The Girl Before", "J.P. Delaney", "Roman van J.P. Delaney uit 2017.", "Twee vrouwen bewonen na elkaar hetzelfde minimalistische huis met strenge regels.", "Werd verteld vanuit twee tijdlijnen."],
      ["Big Little Lies", "Liane Moriarty", "Roman van Liane Moriarty uit 2014.", "Speelt zich af onder ouders op een Australische basisschool, rond een fataal incident.", "Werd in 2017 bewerkt tot een bekroonde televisieserie."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Harlan Coben",
    categorieSlug: "thrillers-spanning",
    omschrijving: "Harlan Coben schrijft sinds de jaren negentig thrillers, waarvan er meerdere tot Netflix-series zijn bewerkt.",
    scenePrompt: "a suburban American street at night with a single porch light on, suspenseful quiet atmosphere",
    items: [
      ["Tell No One", "Harlan Coben", "Roman uit 2001.", "Een arts krijgt jaren na de moord op zijn vrouw een mysterieus bericht.", "In 2006 in Frankrijk verfilmd als Ne le dis à personne."],
      ["Gone for Good", "Harlan Coben", "Roman uit 2002.", "Draait om een man die op zoek gaat naar zijn verdwenen broer.", "Staat op zichzelf, los van Cobens Myron Bolitar-reeks."],
      ["The Innocent", "Harlan Coben", "Roman uit 2005.", "Volgt een man wiens verleden hem jaren later weer inhaalt.", "Werd in 2011 in Frankrijk verfilmd."],
      ["Just One Look", "Harlan Coben", "Roman uit 2004.", "Een vrouw ontdekt een oude foto die niet in haar fotorolletje thuishoort.", "Zet een reeks gebeurtenissen in gang die haar gezin bedreigen."],
      ["No Second Chance", "Harlan Coben", "Roman uit 2003.", "Een arts wordt neergeschoten en zijn dochter ontvoerd.", "Werd in 2015 in Frankrijk verfilmd."],
      ["Missing You", "Harlan Coben", "Roman uit 2014.", "Een rechercheur komt via een datingapp haar verdwenen verloofde tegen.", "Combineert een romantische lijn met een misdaadplot."],
      ["Fool Me Once", "Harlan Coben", "Roman uit 2016.", "Een vrouw ziet haar vermoorde man terug op beveiligingsbeelden.", "Werd in 2022 bewerkt tot een Netflix-serie."],
      ["The Stranger", "Harlan Coben", "Roman uit 2015.", "Een onbekende man onthult een gezinsgeheim met verstrekkende gevolgen.", "Werd in 2020 bewerkt tot een Netflix-serie."],
      ["Run Away", "Harlan Coben", "Roman uit 2019.", "Een vader gaat op zoek naar zijn verslaafde dochter in New York.", "Stond bij verschijning direct bovenaan meerdere bestsellerlijsten."],
      ["Win", "Harlan Coben", "Roman uit 2020.", "Introduceert Windsor Horne Lockwood III als hoofdpersoon.", "Werd in 2024 bewerkt tot een Netflix-serie."],
    ],
  },
  {
    titel: "Top 10 Beste True Crime-boeken",
    categorieSlug: "thrillers-spanning",
    omschrijving: "Non-fictieboeken over echte misdrijven, van klassiekers uit de jaren zestig tot recente bestsellers.",
    scenePrompt: "an old case file with newspaper clippings and a magnifying glass on a dark wooden table",
    items: [
      ["In Cold Blood", "Truman Capote", "Non-fictieboek uit 1966.", "Reconstrueert de moord op een gezin in Kansas in 1959.", "Geldt als een van de grondleggers van het true-crime-genre."],
      ["Helter Skelter", "Vincent Bugliosi", "Non-fictieboek uit 1974.", "Geschreven door de officier van justitie in de zaak tegen Charles Manson.", "Een van de bestverkochte true-crime-boeken ooit."],
      ["The Executioner's Song", "Norman Mailer", "Non-fictieroman uit 1979.", "Behandelt het leven en de executie van moordenaar Gary Gilmore.", "Won in 1980 de Pulitzerprijs."],
      ["I'll Be Gone in the Dark", "Michelle McNamara", "Non-fictieboek uit 2018.", "Gaat over de jacht op de zogeheten Golden State Killer.", "Postuum uitgegeven, na de dood van de auteur in 2016."],
      ["The Stranger Beside Me", "Ann Rule", "Non-fictieboek uit 1980.", "Geschreven door een auteur die persoonlijk bevriend was met seriemoordenaar Ted Bundy.", "Combineert persoonlijke herinneringen met journalistiek onderzoek."],
      ["Killers of the Flower Moon", "David Grann", "Non-fictieboek uit 2017.", "Behandelt een reeks moorden op leden van de Osage-natie in de jaren twintig.", "In 2023 verfilmd door Martin Scorsese."],
      ["Midnight in the Garden of Good and Evil", "John Berendt", "Non-fictieboek uit 1994.", "Draait om een geruchtmakende moordzaak in Savannah, Georgia.", "Stond meer dan vier jaar op de bestsellerlijst van The New York Times."],
      ["The Devil in the White City", "Erik Larson", "Non-fictieboek uit 2003.", "Combineert het verhaal van de Wereldtentoonstelling van 1893 in Chicago met dat van een seriemoordenaar.", "Genomineerd voor de National Book Award."],
      ["Fatal Vision", "Joe McGinniss", "Non-fictieboek uit 1983.", "Behandelt de zaak tegen legerarts Jeffrey MacDonald.", "Zorgde na publicatie voor een langlopende rechtszaak tussen auteur en onderwerp."],
      ["Bad Blood", "John Carreyrou", "Non-fictieboek uit 2018.", "Onthult de fraude bij bloedtestbedrijf Theranos.", "Geschreven door de journalist die de zaak aan het licht bracht."],
    ],
  },
  {
    titel: "Top 10 Beste Scandinavische Thrillers",
    categorieSlug: "thrillers-spanning",
    omschrijving: "Thrillers uit Zweden, Noorwegen en Denemarken, bekend om hun sombere sfeer en maatschappijkritische ondertoon.",
    scenePrompt: "a snowy Scandinavian forest at dusk with a single cabin light, cold moody atmosphere",
    items: [
      ["The Snowman", "Jo Nesbø", "Roman uit 2007, onderdeel van de Harry Hole-reeks.", "Een rechercheur jaagt op een seriemoordenaar die een sneeuwpop achterlaat als visitekaartje.", "In 2017 verfilmd met Michael Fassbender."],
      ["Smilla's Sense of Snow", "Peter Høeg", "Roman uit 1992.", "Een Deens-Groenlandse vrouw onderzoekt de verdachte dood van een buurjongen.", "Werd in 1997 verfilmd."],
      ["The Keeper of Lost Causes", "Jussi Adler-Olsen", "Roman uit 2007.", "Introduceert rechercheur Carl Mørck en de Deense Afdeling Q voor koude zaken.", "Eerste deel van een langlopende reeks."],
      ["Faceless Killers", "Henning Mankell", "Roman uit 1991, het eerste boek met rechercheur Kurt Wallander.", "Speelt zich af in het fictieve Zweedse Ystad.", "Legde mede de basis voor het moderne Scandinavische thrillergenre."],
      ["The Ice Princess", "Camilla Läckberg", "Roman uit 2003.", "Speelt zich af in het Zweedse kustplaatsje Fjällbacka.", "Läckbergs debuut en start van de Fjällbacka-reeks."],
      ["The Redbreast", "Jo Nesbø", "Roman uit 2000, derde deel van de Harry Hole-reeks.", "Combineert een hedendaagse moordzaak met gebeurtenissen uit de Tweede Wereldoorlog.", "Geldt als het boek waarmee Nesbø internationaal doorbrak."],
      ["1793", "Niklas Natt och Dag", "Debuutroman van Niklas Natt och Dag uit 2017.", "Speelt zich af in het achttiende-eeuwse Stockholm.", "Won meerdere Zweedse literaire prijzen."],
      ["The Girl with the Dragon Tattoo", "Stieg Larsson", "Roman van Stieg Larsson, postuum uitgegeven in 2005.", "Eerste deel van de Millennium-trilogie.", "Larsson overleed in 2004, voor publicatie van het boek."],
      ["The Hypnotist", "Lars Kepler", "Roman uit 2009, geschreven door het schrijversduo achter het pseudoniem Lars Kepler.", "Introduceert rechercheur Joona Linna.", "Werd in 2012 verfilmd."],
      ["Blackwater", "Kerstin Ekman", "Roman van Kerstin Ekman uit 1993.", "Draait om een onopgeloste dubbele moord in het noorden van Zweden.", "Wordt gezien als een vroeg voorbeeld van de Scandinavische thriller."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Karin Slaughter",
    categorieSlug: "thrillers-spanning",
    omschrijving: "Karin Slaughter schrijft sinds 2001 thrillers, vaak met een forensische inslag en terugkerende personages.",
    scenePrompt: "a forensic evidence table with gloves and a case folder under harsh light, clinical crime atmosphere",
    items: [
      ["Blindsighted", "Karin Slaughter", "Debuutroman van Karin Slaughter uit 2001.", "Introduceert patholoog-anatoom Sara Linton in het fictieve Grant County.", "Eerste deel van de Grant County-reeks."],
      ["Kisscut", "Karin Slaughter", "Roman uit 2002, tweede deel van de Grant County-reeks.", "Behandelt onder meer geweld tegen kinderen.", "Bouwt voort op personages uit Blindsighted."],
      ["A Faint Cold Fear", "Karin Slaughter", "Roman uit 2003, onderdeel van de Grant County-reeks.", "Draait om een reeks zelfmoorden onder studenten die mogelijk moorden blijken.", "Zet de samenwerking tussen Sara Linton en rechercheur Jeffrey Tolliver voort."],
      ["Triptych", "Karin Slaughter", "Roman uit 2006.", "Introduceert agent Will Trent van het Georgia Bureau of Investigation.", "Eerste deel van de Will Trent-reeks."],
      ["Fractured", "Karin Slaughter", "Roman uit 2008, tweede deel van de Will Trent-reeks.", "Speelt zich af in een welgestelde buitenwijk van Atlanta.", "Bouwt de samenwerking tussen Will Trent en Sara Linton verder uit."],
      ["Undone", "Karin Slaughter", "Roman uit 2009.", "Brengt de personages uit de Grant County- en Will Trent-reeksen voor het eerst samen.", "Vormt een keerpunt in Slaughters uitgebreide thrillerwereld."],
      ["Criminal", "Karin Slaughter", "Roman uit 2012.", "Combineert een hedendaagse zaak met flashbacks naar de jaren zeventig.", "Geeft achtergrond bij het personage Amanda Wagner."],
      ["Pretty Girls", "Karin Slaughter", "Op zichzelf staande roman uit 2015.", "Draait om twee zussen die het spoor volgen van hun jaren eerder verdwenen zus.", "Staat los van Slaughters vaste reeksen."],
      ["The Good Daughter", "Karin Slaughter", "Op zichzelf staande roman uit 2017.", "Volgt twee zussen die als kind een gewelddadige aanval overleefden.", "Werd genomineerd voor meerdere thrillerprijzen."],
      ["False Witness", "Karin Slaughter", "Op zichzelf staande roman uit 2021.", "Een advocate wordt geconfronteerd met een zaak uit haar eigen verleden.", "Behandelt onder meer de nasleep van de coronapandemie."],
    ],
  },
  // --- Fantasy & Sci-fi ---
  {
    titel: "Top 10 Beste Fantasy Boeken Aller Tijden",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "Werelden, magie en epische verhaallijnen. Deze titels worden veelvuldig genoemd als hoogtepunten binnen het fantasygenre.",
    scenePrompt: "an ancient glowing spellbook surrounded by floating magical particles in a mystical library",
    items: [
      ["The Lord of the Rings", "J.R.R. Tolkien", "Roman uit 1954-1955.", "Speelt zich af in de fictieve wereld Midden-aarde.", "Verfilmd door Peter Jackson tussen 2001 en 2003."],
      ["A Game of Thrones", "George R.R. Martin", "Roman uit 1996, eerste deel van A Song of Ice and Fire.", "Volgt meerdere adellijke families in de strijd om de IJzeren Troon.", "Vormde de basis voor de televisieserie Game of Thrones."],
      ["Harry Potter and the Philosopher's Stone", "J.K. Rowling", "Roman uit 1997.", "Het eerste deel van de zevendelige Harry Potter-reeks.", "Werd aanvankelijk door twaalf uitgevers afgewezen."],
      ["The Name of the Wind", "Patrick Rothfuss", "Debuutroman van Patrick Rothfuss uit 2007.", "Vertelt het levensverhaal van magiër Kvothe.", "Rothfuss werkte er meer dan tien jaar aan voor publicatie."],
      ["Mistborn: The Final Empire", "Brandon Sanderson", "Roman uit 2006.", "Speelt zich af in een wereld beheerst door een schijnbaar onoverwinnelijke keizer.", "Bouwt op een origineel magiesysteem rond het verteren van metalen."],
      ["The Hobbit", "J.R.R. Tolkien", "Roman uit 1937.", "Voorverhaal van The Lord of the Rings.", "Volgt hobbit Bilbo Balings op een onverwachte reis."],
      ["The Way of Kings", "Brandon Sanderson", "Roman uit 2010, eerste deel van de Stormlight Archive.", "Gepland als een reeks van tien delen.", "Combineert meerdere verhaallijnen in een uitgebreide fantasywereld."],
      ["The Lion, the Witch and the Wardrobe", "C.S. Lewis", "Roman uit 1950, eerste gepubliceerde deel van The Chronicles of Narnia.", "Vier kinderen ontdekken een magische wereld via een kledingkast.", "Bevat expliciete christelijke symboliek."],
      ["Eragon", "Christopher Paolini", "Debuutroman van Christopher Paolini uit 2002.", "Volgt een jongen die een drakenei vindt.", "Paolini begon met schrijven toen hij vijftien was."],
      ["The Eye of the World", "Robert Jordan", "Roman uit 1990, eerste deel van The Wheel of Time.", "De reeks telt uiteindelijk veertien hoofddelen.", "Na Jordans dood in 2007 afgemaakt door Brandon Sanderson."],
    ],
  },
  {
    titel: "Top 10 Beste Sciencefiction Boeken",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "Boeken die technologie, ruimtevaart en toekomstscenario's verkennen. Meerdere titels op deze lijst worden gezien als grondleggers van het genre.",
    scenePrompt: "a lone astronaut silhouette against a vast starfield and distant planet, science fiction atmosphere",
    items: [
      ["Dune", "Frank Herbert", "Roman uit 1965.", "Speelt zich af op de woestijnplaneet Arrakis.", "Won zowel de Hugo Award als de Nebula Award."],
      ["Foundation", "Isaac Asimov", "Roman uit 1951.", "Draait om een wiskundige die de val van een galactisch rijk voorspelt.", "Eerste deel van Asimovs uitgebreide Foundation-reeks."],
      ["Do Androids Dream of Electric Sheep?", "Philip K. Dick", "Roman uit 1968.", "Vormde de basis voor de film Blade Runner uit 1982.", "Behandelt de vraag wat mensen onderscheidt van kunstmatige wezens."],
      ["Ender's Game", "Orson Scott Card", "Roman uit 1985.", "Volgt een kind dat wordt getraind om een oorlog tegen een buitenaardse soort te leiden.", "Won zowel de Hugo Award als de Nebula Award."],
      ["The Martian", "Andy Weir", "Roman uit 2011, aanvankelijk zelf online gepubliceerd.", "Volgt een astronaut die alleen achterblijft op Mars.", "In 2015 verfilmd met Matt Damon."],
      ["Neuromancer", "William Gibson", "Roman uit 1984.", "Geldt als grondlegger van het cyberpunk-genre.", "Introduceerde het concept cyberspace in de populaire cultuur."],
      ["The Left Hand of Darkness", "Ursula K. Le Guin", "Roman uit 1969.", "Verkent een samenleving zonder vast geslacht.", "Won zowel de Hugo Award als de Nebula Award."],
      ["Fahrenheit 451", "Ray Bradbury", "Roman uit 1953.", "Speelt zich af in een samenleving waar boeken verboden zijn.", "De titel verwijst naar de temperatuur waarop papier ontbrandt."],
      ["Slaughterhouse-Five", "Kurt Vonnegut", "Roman uit 1969.", "Combineert sciencefiction met Vonneguts ervaringen tijdens het bombardement op Dresden.", "Speelt met een niet-lineaire tijdlijn."],
      ["The War of the Worlds", "H.G. Wells", "Roman uit 1898.", "Een van de vroegste verhalen over een invasie vanuit de ruimte.", "Zorgde in 1938 voor massale paniek na een radiobewerking van Orson Welles."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Tolkien",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "J.R.R. Tolkien schreef naast The Lord of the Rings meerdere andere werken, waarvan een deel postuum werd uitgegeven door zijn zoon Christopher.",
    scenePrompt: "an old map of a fantasy world with mountains and forests illuminated by candlelight",
    items: [
      ["The Hobbit", "J.R.R. Tolkien", "Roman uit 1937.", "Geschreven als voorverhaal, jaren vóór The Lord of the Rings.", "Volgt hobbit Bilbo Balings op een onverwachte reis."],
      ["The Fellowship of the Ring", "J.R.R. Tolkien", "Roman uit 1954, eerste deel van The Lord of the Rings.", "Introduceert de queeste om de Ene Ring te vernietigen.", "Tolkien werkte er meer dan tien jaar aan."],
      ["The Two Towers", "J.R.R. Tolkien", "Roman uit 1954, tweede deel van The Lord of the Rings.", "Volgt de reisgenoten nadat het gezelschap uiteenvalt.", "Introduceert onder meer het personage Gollem uitgebreider."],
      ["The Return of the King", "J.R.R. Tolkien", "Roman uit 1955, derde deel van The Lord of the Rings.", "Sluit de trilogie af met de val van Sauron.", "Bevat uitgebreide appendices over de geschiedenis van Midden-aarde."],
      ["The Silmarillion", "J.R.R. Tolkien", "Postuum uitgegeven in 1977.", "Beschrijft de vroegste geschiedenis van Midden-aarde.", "Samengesteld door zijn zoon Christopher Tolkien."],
      ["Unfinished Tales", "J.R.R. Tolkien", "Postuum uitgegeven in 1980.", "Bevat onvoltooide verhalen en achtergrondmateriaal over Midden-aarde.", "Eveneens samengesteld door Christopher Tolkien."],
      ["The Children of Húrin", "J.R.R. Tolkien", "Postuum samengesteld en uitgegeven in 2007.", "Vertelt een tragisch verhaal uit het Eerste Tijdperk van Midden-aarde.", "Christopher Tolkien werkte losse fragmenten van zijn vader om tot een doorlopend verhaal."],
      ["Roverandom", "J.R.R. Tolkien", "Geschreven in 1927, postuum uitgegeven in 1998.", "Een kinderverhaal over een hond die in speelgoed verandert.", "Oorspronkelijk bedacht als troostverhaal voor zijn zoon."],
      ["Farmer Giles of Ham", "J.R.R. Tolkien", "Verhaal uit 1949.", "Een komisch verhaal over een boer die per ongeluk een draak verslaat.", "Staat los van de wereld van Midden-aarde."],
      ["The Adventures of Tom Bombadil", "J.R.R. Tolkien", "Dichtbundel uit 1962.", "Bevat gedichten rond het personage Tom Bombadil uit The Lord of the Rings.", "Bundelt werk dat deels al eerder los was gepubliceerd."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken voor Harry Potter-fans",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "De volledige Harry Potter-reeks van J.K. Rowling, aangevuld met een aanverwant boek dat vaak wordt aangeraden aan fans.",
    scenePrompt: "a magical castle silhouette at night with glowing windows and floating candles, fantasy school atmosphere",
    items: [
      ["Harry Potter and the Chamber of Secrets", "J.K. Rowling", "Roman uit 1998, tweede deel van de reeks.", "Introduceert onder meer het personage Dobby.", "Draait om een geheime kamer binnen Zweinstein."],
      ["Harry Potter and the Prisoner of Azkaban", "J.K. Rowling", "Roman uit 1999, derde deel van de reeks.", "Introduceert Sirius Zwarts.", "Wordt vaak genoemd als een van de sterkste delen uit de reeks."],
      ["Harry Potter and the Goblet of Fire", "J.K. Rowling", "Roman uit 2000, vierde deel van de reeks.", "Draait om het Toernooi voor Drie Tovenaarsscholen.", "Aanzienlijk langer dan de eerste drie delen."],
      ["Harry Potter and the Order of the Phoenix", "J.K. Rowling", "Roman uit 2003, vijfde deel van de reeks.", "Het langste boek van de zevendelige serie.", "Introduceert professor Omber."],
      ["Harry Potter and the Half-Blood Prince", "J.K. Rowling", "Roman uit 2005, zesde deel van de reeks.", "Verdiept de achtergrond van antagonist Voldemort.", "Eindigt met een ingrijpende gebeurtenis op Zweinstein."],
      ["Harry Potter and the Deathly Hallows", "J.K. Rowling", "Roman uit 2007, zevende en laatste deel van de reeks.", "Sluit het verhaal van Harry Potter af.", "Verkocht binnen 24 uur na verschijning meer dan elf miljoen exemplaren."],
      ["Fantastic Beasts and Where to Find Them", "J.K. Rowling", "Uitgegeven in 2001 als fictief schoolboek uit de Harry Potter-wereld.", "De opbrengst ging destijds naar het goede doel Comic Relief.", "Vormde later de basis voor een eigen filmreeks."],
      ["The Tales of Beedle the Bard", "J.K. Rowling", "Uitgegeven in 2008.", "Een verzameling fictieve sprookjes uit de Harry Potter-wereld.", "Bevat het verhaal van De Relieken van de Dood."],
      ["Harry Potter and the Cursed Child", "J.K. Rowling, John Tiffany en Jack Thorne", "Toneelscript uit 2016.", "Speelt zich negentien jaar na het laatste boek af.", "Ging in 2016 in Londen in première als toneelstuk."],
      ["The Lightning Thief", "Rick Riordan", "Roman uit 2005, eerste deel van Percy Jackson & the Olympians.", "Combineert Griekse mythologie met een hedendaagse setting.", "Wordt vaak aanbevolen aan Harry Potter-fans vanwege de vergelijkbare schoolsetting."],
    ],
  },
  {
    titel: "Top 10 Beste Dystopische Boeken",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "Boeken die een somber toekomstbeeld van de samenleving schetsen. Veel titels uit dit genre worden gebruikt in het onderwijs.",
    scenePrompt: "a grey concrete cityscape under a red warning sky, oppressive dystopian atmosphere",
    items: [
      ["1984", "George Orwell", "Roman uit 1949.", "Beschrijft een totalitaire staat onder constant toezicht.", "Introduceerde termen als newspeak en Big Brother."],
      ["Brave New World", "Aldous Huxley", "Roman uit 1932.", "Beschrijft een maatschappij gebaseerd op genetische manipulatie en conditionering.", "Wordt vaak samen met 1984 genoemd als grondlegger van het genre."],
      ["Fahrenheit 451", "Ray Bradbury", "Roman uit 1953.", "Speelt zich af in een samenleving waar boeken verboden zijn.", "De titel verwijst naar de temperatuur waarop papier ontbrandt."],
      ["The Handmaid's Tale", "Margaret Atwood", "Roman uit 1985.", "Speelt zich af in een theocratische staat waar vrouwen fundamentele rechten zijn ontnomen.", "Werd in 2017 bewerkt tot een bekroonde televisieserie."],
      ["The Hunger Games", "Suzanne Collins", "Roman uit 2008.", "Speelt zich af in een samenleving waar jongeren verplicht tegen elkaar vechten.", "Werd tussen 2012 en 2015 verfilmd in vier delen."],
      ["Divergent", "Veronica Roth", "Debuutroman van Veronica Roth uit 2011.", "Speelt zich af in een samenleving verdeeld in vaste karaktergroepen.", "Werd tussen 2014 en 2016 verfilmd."],
      ["We", "Jevgeni Zamjatin", "Roman uit 1924.", "Beschrijft een totalitaire staat gebaseerd op wiskundige logica.", "Beïnvloedde latere schrijvers als Orwell en Huxley."],
      ["Never Let Me Go", "Kazuo Ishiguro", "Roman uit 2005.", "Speelt zich af op een school waar leerlingen een verontrustende toekomst wacht.", "Ishiguro ontving in 2017 de Nobelprijs voor Literatuur."],
      ["The Road", "Cormac McCarthy", "Roman uit 2006.", "Volgt een vader en zoon door een verwoest, postapocalyptisch landschap.", "Won in 2007 de Pulitzerprijs."],
      ["Station Eleven", "Emily St. John Mandel", "Roman uit 2014.", "Speelt zich af voor en na een wereldwijde pandemie.", "Werd in 2021 bewerkt tot een televisieserie."],
    ],
  },
  {
    titel: "Top 10 Beste Fantasy-series voor Volwassenen",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "Meerdelige fantasyreeksen gericht op een volwassen publiek, vaak met complexere thema's dan jeugdfantasy.",
    scenePrompt: "a grand fantasy throne room with dramatic shadows and a single shaft of light",
    items: [
      ["A Song of Ice and Fire", "George R.R. Martin", "Reeks gestart in 1996.", "Volgt meerdere adellijke families in de strijd om de IJzeren Troon.", "Vormde de basis voor de televisieserie Game of Thrones."],
      ["The Stormlight Archive", "Brandon Sanderson", "Reeks gestart in 2010.", "Gepland als een reeks van tien hoofddelen.", "Speelt zich af op de planeet Roshar."],
      ["The Kingkiller Chronicle", "Patrick Rothfuss", "Reeks gestart in 2007.", "Vertelt het levensverhaal van magiër Kvothe.", "Het derde deel is nog altijd niet verschenen."],
      ["The Wheel of Time", "Robert Jordan", "Reeks gestart in 1990.", "Telt uiteindelijk veertien hoofddelen.", "Na Jordans dood in 2007 afgemaakt door Brandon Sanderson."],
      ["The First Law", "Joe Abercrombie", "Reeks gestart in 2006.", "Bekend om zijn morally grey personages en donkere humor.", "Draagt bij aan de zogeheten grimdark-stroming binnen fantasy."],
      ["Mistborn", "Brandon Sanderson", "Reeks gestart in 2006.", "Gebouwd rond een origineel magiesysteem met metalen.", "De eerste trilogie speelt zich af in het Final Empire."],
      ["The Broken Earth", "N.K. Jemisin", "Reeks gestart in 2015.", "Het eerste deel, The Fifth Season, won in 2016 de Hugo Award.", "Jemisin won voor alle drie de delen achtereenvolgens de Hugo Award."],
      ["The Malazan Book of the Fallen", "Steven Erikson", "Reeks gestart in 1999.", "Telt tien omvangrijke hoofddelen.", "Staat bekend om zijn complexe, niet-lineaire verhaalstructuur."],
      ["The Witcher", "Andrzej Sapkowski", "Reeks gestart in 1993.", "Volgt monsterjager Geralt van Rivia.", "Vormde de basis voor zowel videogames als een televisieserie."],
      ["Discworld", "Terry Pratchett", "Reeks gestart in 1983.", "Telt uiteindelijk meer dan veertig delen.", "Bekend om zijn satirische kijk op fantasyclichés."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Brandon Sanderson",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "Brandon Sanderson staat bekend om zijn hoge schrijftempo en originele magiesystemen binnen het fantasygenre.",
    scenePrompt: "glowing metallic dust swirling around a silhouette on a rooftop at night, magical fantasy atmosphere",
    items: [
      ["Mistborn: The Final Empire", "Brandon Sanderson", "Roman uit 2006.", "Eerste deel van de originele Mistborn-trilogie.", "Gebouwd rond een magiesysteem waarbij metalen worden verteerd."],
      ["The Way of Kings", "Brandon Sanderson", "Roman uit 2010.", "Eerste deel van de Stormlight Archive.", "Gepland als een reeks van tien delen."],
      ["Elantris", "Brandon Sanderson", "Debuutroman van Brandon Sanderson uit 2005.", "Speelt zich af in een ooit magische, nu vervallen stad.", "Staat op zichzelf, los van zijn latere series."],
      ["Warbreaker", "Brandon Sanderson", "Roman uit 2009.", "Gebouwd rond een magiesysteem gebaseerd op kleur en adem.", "Werd gratis online gepubliceerd naast de reguliere uitgave."],
      ["The Hero of Ages", "Brandon Sanderson", "Roman uit 2008.", "Derde en afsluitende deel van de originele Mistborn-trilogie.", "Bouwt de wereld en het magiesysteem uit de eerdere delen verder uit."],
      ["Words of Radiance", "Brandon Sanderson", "Roman uit 2014.", "Tweede deel van de Stormlight Archive.", "Zet het verhaal van Kaladin en Shallan voort."],
      ["Oathbringer", "Brandon Sanderson", "Roman uit 2017.", "Derde deel van de Stormlight Archive.", "Een van de langste boeken uit de reeks."],
      ["Skyward", "Brandon Sanderson", "Roman uit 2018.", "Eerste deel van een sciencefiction-jeugdreeks.", "Volgt een jonge piloot die droomt van ruimtevaart."],
      ["The Rithmatist", "Brandon Sanderson", "Roman uit 2013.", "Speelt zich af in een alternatieve versie van de Verenigde Staten.", "Gebouwd rond een magiesysteem met tekeningen als wapen."],
      ["Tress of the Emerald Sea", "Brandon Sanderson", "Roman uit 2023.", "Oorspronkelijk uitgegeven als een van vier geheime projecten via crowdfunding.", "Speelt zich af op zeeën van gekleurd sporenpoeder."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Draken",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "Fantasyboeken waarin draken een hoofdrol spelen, van klassiekers tot recente bestsellers.",
    scenePrompt: "a massive dragon perched on a mountain peak against a stormy sky, epic fantasy atmosphere",
    items: [
      ["Eragon", "Christopher Paolini", "Debuutroman van Christopher Paolini uit 2002.", "Volgt een jongen die een drakenei vindt en opgroeit met de draak Saphira.", "Startte een vierdelige reeks."],
      ["A Game of Thrones", "George R.R. Martin", "Roman uit 1996.", "Introduceert onder meer de laatste levende draken van de wereld.", "Draken spelen een steeds grotere rol in latere delen van de reeks."],
      ["The Hobbit", "J.R.R. Tolkien", "Roman uit 1937.", "Draait deels om de draak Smaug, die een koninkrijk heeft ingenomen.", "Smaug geldt als een van de bekendste draken uit de literatuur."],
      ["Dealing with Dragons", "Patricia C. Wrede", "Roman uit 1990.", "Volgt een prinses die vrijwillig bij een draak gaat wonen.", "Eerste deel van de Enchanted Forest Chronicles."],
      ["His Majesty's Dragon", "Naomi Novik", "Debuutroman van Naomi Novik uit 2006.", "Speelt zich af tijdens de napoleontische oorlogen, met draken als luchtmacht.", "Eerste deel van de Temeraire-reeks."],
      ["The Rage of Dragons", "Evan Winter", "Roman uit 2019.", "Combineert een op Afrikaanse cultuur geïnspireerde wereld met draken.", "Oorspronkelijk in eigen beheer uitgegeven."],
      ["Dragonflight", "Anne McCaffrey", "Roman uit 1968.", "Eerste boek van de Pern-reeks.", "McCaffrey was de eerste vrouw die een Hugo Award voor fictie won."],
      ["Fourth Wing", "Rebecca Yarros", "Roman uit 2023.", "Speelt zich af op een academie waar cadetten worden gekoppeld aan draken.", "Werd mede populair via het platform TikTok."],
      ["How to Train Your Dragon", "Cressida Cowell", "Roman uit 2003.", "Eerste deel van een kinderboekenreeks.", "Vormde de basis voor de gelijknamige filmreeks."],
      ["The Priory of the Orange Tree", "Samantha Shannon", "Roman uit 2019.", "Een op zichzelf staand fantasyboek van meer dan achthonderd pagina's.", "Combineert meerdere culturen met eigen drakenmythologieën."],
    ],
  },
  {
    titel: "Top 10 Beste Sciencefiction-klassiekers",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "Vroege sciencefictionwerken die het genre blijvend hebben beïnvloed, van de negentiende eeuw tot de jaren zestig.",
    scenePrompt: "a vintage brass rocket ship illustration with stars, retro science fiction poster style",
    items: [
      ["The War of the Worlds", "H.G. Wells", "Roman uit 1898.", "Een van de vroegste verhalen over een invasie vanuit de ruimte.", "Zorgde in 1938 voor massale paniek na een radiobewerking."],
      ["Foundation", "Isaac Asimov", "Roman uit 1951.", "Draait om een wiskundige die de val van een galactisch rijk voorspelt.", "Eerste deel van Asimovs uitgebreide Foundation-reeks."],
      ["Do Androids Dream of Electric Sheep?", "Philip K. Dick", "Roman uit 1968.", "Vormde de basis voor de film Blade Runner uit 1982.", "Stelt de vraag wat mensen onderscheidt van kunstmatige wezens."],
      ["Twenty Thousand Leagues Under the Sea", "Jules Verne", "Roman uit 1870.", "Volgt kapitein Nemo en zijn onderzeeër de Nautilus.", "Een van de vroegste werken binnen het genre."],
      ["The Time Machine", "H.G. Wells", "Roman uit 1895.", "Introduceerde het concept van een machine om door de tijd te reizen.", "Het woord tijdmachine werd door dit boek gepopulariseerd."],
      ["I, Robot", "Isaac Asimov", "Verhalenbundel uit 1950.", "Introduceerde de invloedrijke drie wetten van de robotica.", "Vormde later de losse basis voor de gelijknamige film uit 2004."],
      ["A Clockwork Orange", "Anthony Burgess", "Roman uit 1962.", "Speelt zich af in een gewelddadige nabije toekomst.", "In 1971 verfilmd door Stanley Kubrick."],
      ["Solaris", "Stanisław Lem", "Roman uit 1961.", "Draait om een levende, ondoorgrondelijke oceaan op een verre planeet.", "Werd meermaals verfilmd, onder meer in 1972 en 2002."],
      ["Childhood's End", "Arthur C. Clarke", "Roman uit 1953.", "Beschrijft de komst van buitenaardse wezens die de mensheid begeleiden.", "Geldt als een van Clarkes invloedrijkste werken."],
      ["2001: A Space Odyssey", "Arthur C. Clarke", "Roman uit 1968.", "Geschreven parallel aan de gelijknamige film van Stanley Kubrick.", "Verkent onder meer kunstmatige intelligentie via de computer HAL 9000."],
    ],
  },
  {
    titel: "Top 10 Beste Fantasy Boeken voor Beginners",
    categorieSlug: "fantasy-sci-fi",
    omschrijving: "Toegankelijke fantasytitels om het genre te ontdekken, zonder meteen aan een omvangrijke reeks te beginnen.",
    scenePrompt: "a young reader's hand opening a glowing fantasy book on a cozy blanket, warm inviting atmosphere",
    items: [
      ["The Hobbit", "J.R.R. Tolkien", "Roman uit 1937.", "Korter en toegankelijker dan Tolkiens latere The Lord of the Rings.", "Volgt hobbit Bilbo Balings op een onverwachte reis."],
      ["Harry Potter and the Philosopher's Stone", "J.K. Rowling", "Roman uit 1997.", "Het eerste deel van de zevendelige Harry Potter-reeks.", "Geschreven voor een breed, ook jong publiek."],
      ["Eragon", "Christopher Paolini", "Debuutroman van Christopher Paolini uit 2002.", "Volgt een jongen die een drakenei vindt.", "Toegankelijk instapboek binnen het drakenfantasy-subgenre."],
      ["The Lion, the Witch and the Wardrobe", "C.S. Lewis", "Roman uit 1950.", "Vier kinderen ontdekken een magische wereld via een kledingkast.", "Kort en overzichtelijk als eerste kennismaking met fantasy."],
      ["The Lightning Thief", "Rick Riordan", "Roman uit 2005.", "Combineert Griekse mythologie met een hedendaagse setting.", "Eerste deel van Percy Jackson & the Olympians."],
      ["Stardust", "Neil Gaiman", "Roman uit 1998.", "Een op zichzelf staand sprookjesachtig verhaal.", "In 2007 verfilmd."],
      ["The Name of the Wind", "Patrick Rothfuss", "Debuutroman van Patrick Rothfuss uit 2007.", "Vertelt het levensverhaal van magiër Kvothe.", "Wordt vaak aangeraden als eerste stap richting uitgebreidere fantasyreeksen."],
      ["Howl's Moving Castle", "Diana Wynne Jones", "Roman uit 1986.", "Een jonge vrouw wordt betoverd tot oude vrouw en vlucht naar een lopend kasteel.", "In 2004 verfilmd door Studio Ghibli."],
      ["The Graveyard Book", "Neil Gaiman", "Roman uit 2008.", "Volgt een jongen die opgroeit op een begraafplaats.", "Won in 2009 de Newbery Medal."],
      ["A Wizard of Earthsea", "Ursula K. Le Guin", "Roman uit 1968.", "Volgt een jonge tovenaar die leert omgaan met zijn krachten.", "Geldt als een van de invloedrijkste young-adultfantasyboeken."],
    ],
  },
  // --- Romans ---
  {
    titel: "Top 10 Mooiste Liefdesromans",
    categorieSlug: "romans",
    omschrijving: "Romans waarin een liefdesrelatie de kern van het verhaal vormt, van negentiende-eeuwse klassiekers tot moderne bestsellers.",
    scenePrompt: "two silhouettes holding hands on a beach at sunset, warm romantic golden hour lighting",
    items: [
      ["Pride and Prejudice", "Jane Austen", "Roman uit 1813.", "Draait om de relatie tussen Elizabeth Bennet en Mr. Darcy.", "Een van de meest heruitgegeven romans in de Engelse taal."],
      ["Me Before You", "Jojo Moyes", "Roman uit 2012.", "Volgt de relatie tussen een verzorgster en haar verlamde patiënt.", "In 2016 verfilmd."],
      ["The Notebook", "Nicholas Sparks", "Roman uit 1996.", "Vertelt over een levenslange liefde, verteld vanuit een verpleeghuis.", "In 2004 verfilmd."],
      ["Outlander", "Diana Gabaldon", "Debuutroman van Diana Gabaldon uit 1991.", "Combineert tijdreizen met een liefdesverhaal in achttiende-eeuws Schotland.", "Eerste deel van een omvangrijke boekenreeks."],
      ["The Time Traveler's Wife", "Audrey Niffenegger", "Debuutroman van Audrey Niffenegger uit 2003.", "Draait om een relatie waarin een van de twee ongecontroleerd door de tijd reist.", "In 2009 verfilmd."],
      ["Jane Eyre", "Charlotte Brontë", "Roman uit 1847.", "Volgt een weeskind dat gouvernante wordt op een afgelegen landgoed.", "Geldt als een van de eerste romans met een sterke vrouwelijke ik-verteller."],
      ["Norwegian Wood", "Haruki Murakami", "Roman van Haruki Murakami uit 1987.", "Speelt zich af in het Tokio van de jaren zestig.", "Het boek dat Murakami internationaal bekend maakte."],
      ["One Day", "David Nicholls", "Roman uit 2009.", "Volgt twee personages op dezelfde dag, elk jaar opnieuw, over twintig jaar.", "In 2011 verfilmd."],
      ["P.S. I Love You", "Cecelia Ahern", "Debuutroman van Cecelia Ahern uit 2004.", "Een vrouw ontvangt na de dood van haar man een reeks brieven van hem.", "In 2007 verfilmd."],
      ["The Fault in Our Stars", "John Green", "Roman uit 2012.", "Vertelt over twee tieners met kanker die verliefd op elkaar worden.", "In 2014 verfilmd."],
    ],
  },
  {
    titel: "Top 10 Beste Romans om Cadeau te Geven",
    categorieSlug: "romans",
    omschrijving: "Romans die geschikt zijn voor een breed publiek en zich goed lenen als cadeau, van klassiekers tot recente bestsellers.",
    scenePrompt: "a wrapped book with a ribbon next to a warm cup of tea, cozy gift-giving atmosphere",
    items: [
      ["The Alchemist", "Paulo Coelho", "Roman uit 1988.", "Volgt een Andalusische herder op zoek naar een verborgen schat.", "Een van de bestverkochte boeken ooit, vertaald in tientallen talen."],
      ["Where the Crawdads Sing", "Delia Owens", "Debuutroman van Delia Owens uit 2018.", "Speelt zich af in de moerassen van North Carolina.", "In 2022 verfilmd."],
      ["Lessons in Chemistry", "Bonnie Garmus", "Debuutroman van Bonnie Garmus uit 2022.", "Speelt zich af in de jaren zestig rond een scheikundige.", "Werd in 2023 bewerkt tot een televisieserie."],
      ["The Seven Husbands of Evelyn Hugo", "Taylor Jenkins Reid", "Roman uit 2017.", "Vertelt het levensverhaal van een fictieve Hollywoodster.", "Werd mede populair dankzij het platform TikTok."],
      ["Eleanor Oliphant Is Completely Fine", "Gail Honeyman", "Debuutroman van Gail Honeyman uit 2017.", "Volgt een sociaal geïsoleerde vrouw die langzaam opent naar de buitenwereld.", "Won de Costa Book Award voor beste debuut."],
      ["A Man Called Ove", "Fredrik Backman", "Roman van Fredrik Backman uit 2012.", "Volgt een chagrijnige weduwnaar die tegen wil en dank contact krijgt met zijn buren.", "In 2015 verfilmd in Zweden."],
      ["The Kite Runner", "Khaled Hosseini", "Debuutroman van Khaled Hosseini uit 2003.", "Speelt zich af in Afghanistan, van de jaren zeventig tot na de opkomst van de Taliban.", "In 2007 verfilmd."],
      ["Little Women", "Louisa May Alcott", "Roman uit 1868.", "Volgt de vier zussen van de familie March tijdens en na de Amerikaanse Burgeroorlog.", "Werd meermaals verfilmd, onder meer in 2019."],
      ["The Book Thief", "Markus Zusak", "Roman uit 2005.", "Speelt zich af in Duitsland tijdens de Tweede Wereldoorlog.", "Verteld vanuit het perspectief van de Dood."],
      ["Circe", "Madeline Miller", "Roman van Madeline Miller uit 2018.", "Herschrijft het verhaal van de tovenares Circe uit de Griekse mythologie.", "Genomineerd voor de Women's Prize for Fiction."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Colleen Hoover",
    categorieSlug: "romans",
    omschrijving: "Colleen Hoover schrijft sinds 2012 romans en werd mede via het platform TikTok een van de bestverkochte auteurs van de afgelopen jaren.",
    scenePrompt: "a pastel colored bouquet of flowers next to an open paperback novel on a windowsill",
    items: [
      ["It Ends with Us", "Colleen Hoover", "Roman uit 2016.", "Behandelt onder meer het onderwerp huiselijk geweld.", "In 2024 verfilmd met Blake Lively."],
      ["Verity", "Colleen Hoover", "Roman uit 2018.", "Een schrijfster ontdekt het manuscript van een collega met verontrustende bekentenissen.", "Werd mede populair via het platform TikTok."],
      ["Ugly Love", "Colleen Hoover", "Roman uit 2014.", "Volgt een piloot die geen ruimte laat voor een serieuze relatie.", "Verteld vanuit twee tijdlijnen."],
      ["November 9", "Colleen Hoover", "Roman uit 2015.", "Twee personages spreken jaarlijks op dezelfde dag met elkaar af.", "Op zichzelf staande roman."],
      ["Confess", "Colleen Hoover", "Roman uit 2015.", "Bevat naast tekst ook illustraties die bij het verhaal horen.", "Speelt zich af rond een galerie voor anonieme bekentenissen."],
      ["It Starts with Us", "Colleen Hoover", "Roman uit 2022, vervolg op It Ends with Us.", "Zet het verhaal van Lily voort vanuit een nieuw perspectief.", "Verscheen zes jaar na het eerste deel."],
      ["Reminders of Him", "Colleen Hoover", "Roman uit 2022.", "Volgt een vrouw die na een gevangenisstraf probeert een band op te bouwen met haar dochter.", "Behandelt onder meer rouw en vergeving."],
      ["Slammed", "Colleen Hoover", "Debuutroman van Colleen Hoover uit 2012.", "Draait om een jonge vrouw die verliefd wordt op haar nieuwe buurman.", "Bevat poetry slam als terugkerend thema."],
      ["Point of Retreat", "Colleen Hoover", "Roman uit 2012, vervolg op Slammed.", "Zet het verhaal van Layken en Will voort.", "Tweede deel van de Slammed-reeks."],
      ["Layla", "Colleen Hoover", "Roman uit 2020.", "Combineert een liefdesverhaal met bovennatuurlijke elementen.", "Speelt zich af in een spookhotel."],
    ],
  },
  {
    titel: "Top 10 Beste Feelgood Romans",
    categorieSlug: "romans",
    omschrijving: "Romans met een luchtige toon en een hoopvol einde, geschikt om even helemaal in weg te zakken.",
    scenePrompt: "a sunny outdoor cafe table with a book, iced coffee and blooming flowers, cheerful atmosphere",
    items: [
      ["A Man Called Ove", "Fredrik Backman", "Roman uit 2012.", "Volgt een chagrijnige weduwnaar die tegen wil en dank contact krijgt met zijn buren.", "In 2015 verfilmd in Zweden."],
      ["Eleanor Oliphant Is Completely Fine", "Gail Honeyman", "Debuutroman van Gail Honeyman uit 2017.", "Volgt een sociaal geïsoleerde vrouw die langzaam opent naar de buitenwereld.", "Won de Costa Book Award voor beste debuut."],
      ["The Rosie Project", "Graeme Simsion", "Roman uit 2013.", "Volgt een sociaal onhandige geneticus op zoek naar een levenspartner.", "Werd in meer dan veertig landen uitgegeven."],
      ["Beach Read", "Emily Henry", "Roman uit 2020.", "Twee schrijvers met tegengestelde stijlen dagen elkaar uit tijdens een zomer.", "Bracht Emily Henry internationale bekendheid."],
      ["The House in the Cerulean Sea", "T.J. Klune", "Roman uit 2020.", "Volgt een ambtenaar die een weeshuis voor magische kinderen inspecteert.", "Won de Alex Award voor jongvolwassen fictie."],
      ["Big Little Lies", "Liane Moriarty", "Roman uit 2014.", "Speelt zich af onder ouders op een Australische basisschool.", "In 2017 bewerkt tot een bekroonde televisieserie."],
      ["The Guernsey Literary and Potato Peel Pie Society", "Mary Ann Shaffer", "Roman uit 2008.", "Verteld in briefvorm, kort na de Tweede Wereldoorlog.", "Postuum uitgegeven na de dood van de hoofdauteur."],
      ["Anxious People", "Fredrik Backman", "Roman van Fredrik Backman uit 2019.", "Draait om een mislukte bankoverval die uitmondt in een gijzeling.", "Combineert humor met thema's als eenzaamheid en druk."],
      ["Meet Me at the Lake", "Carley Fortune", "Roman van Carley Fortune uit 2023.", "Speelt zich af rond een familiehotel aan een Canadees meer.", "Wisselt tussen twee verschillende tijdlijnen."],
      ["Evvie Drake Starts Over", "Linda Holmes", "Debuutroman van Linda Holmes uit 2019.", "Volgt een jonge weduwe die een kamer verhuurt aan een voormalig honkbalprof.", "Speelt zich af in een klein plaatsje in Maine."],
    ],
  },
  {
    titel: "Top 10 Meest Ontroerende Boeken",
    categorieSlug: "romans",
    omschrijving: "Boeken die bij veel lezers een sterke emotionele reactie oproepen, van klassiekers tot recente bestsellers.",
    scenePrompt: "a single tear-stained page of an open book beside a candle, emotional intimate atmosphere",
    items: [
      ["The Fault in Our Stars", "John Green", "Roman uit 2012.", "Vertelt over twee tieners met kanker die verliefd op elkaar worden.", "In 2014 verfilmd."],
      ["A Little Life", "Hanya Yanagihara", "Roman uit 2015.", "Volgt vier vrienden in New York over meerdere decennia.", "Genomineerd voor de Booker Prize."],
      ["Me Before You", "Jojo Moyes", "Roman uit 2012.", "Volgt de relatie tussen een verzorgster en haar verlamde patiënt.", "In 2016 verfilmd."],
      ["The Book Thief", "Markus Zusak", "Roman uit 2005.", "Speelt zich af in Duitsland tijdens de Tweede Wereldoorlog.", "Verteld vanuit het perspectief van de Dood."],
      ["Never Let Me Go", "Kazuo Ishiguro", "Roman uit 2005.", "Speelt zich af op een school waar leerlingen een verontrustende toekomst wacht.", "Ishiguro ontving in 2017 de Nobelprijs voor Literatuur."],
      ["Of Mice and Men", "John Steinbeck", "Roman uit 1937.", "Volgt twee zwervende arbeiders tijdens de Grote Depressie.", "Behoort tot de vaste literatuurlijst op scholen in de Verenigde Staten."],
      ["The Kite Runner", "Khaled Hosseini", "Debuutroman van Khaled Hosseini uit 2003.", "Speelt zich af in Afghanistan, van de jaren zeventig tot na de opkomst van de Taliban.", "In 2007 verfilmd."],
      ["One Day", "David Nicholls", "Roman uit 2009.", "Volgt twee personages op dezelfde dag, elk jaar opnieuw, over twintig jaar.", "In 2011 verfilmd."],
      ["Where the Crawdads Sing", "Delia Owens", "Debuutroman van Delia Owens uit 2018.", "Speelt zich af in de moerassen van North Carolina.", "In 2022 verfilmd."],
      ["Flowers for Algernon", "Daniel Keyes", "Roman uit 1966.", "Verteld in de vorm van dagboeknotities van een man met een verstandelijke beperking.", "Won zowel de Hugo Award als de Nebula Award."],
    ],
  },
  {
    titel: "Top 10 Beste Familieromans",
    categorieSlug: "romans",
    omschrijving: "Romans die zich uitstrekken over meerdere generaties van dezelfde familie, vaak tegen een historische achtergrond.",
    scenePrompt: "an old family photo album open on a wooden table with faded sepia photographs",
    items: [
      ["One Hundred Years of Solitude", "Gabriel García Márquez", "Roman uit 1967.", "Vertelt de geschiedenis van de familie Buendía in het fictieve dorp Macondo.", "García Márquez ontving in 1982 de Nobelprijs voor Literatuur."],
      ["The Corrections", "Jonathan Franzen", "Roman uit 2001.", "Volgt een Amerikaans gezin rond de laatste gezamenlijke kerst van de ouders.", "Won de National Book Award."],
      ["Little Fires Everywhere", "Celeste Ng", "Roman uit 2017.", "Speelt zich af in een nette buitenwijk waar twee gezinnen met elkaar verstrengeld raken.", "In 2020 bewerkt tot een televisieserie."],
      ["East of Eden", "John Steinbeck", "Roman uit 1952.", "Volgt twee families over meerdere generaties in Californië.", "Steinbeck beschouwde het zelf als zijn belangrijkste werk."],
      ["A Little Life", "Hanya Yanagihara", "Roman uit 2015.", "Volgt vier vrienden in New York over meerdere decennia.", "Genomineerd voor de Booker Prize."],
      ["Pachinko", "Min Jin Lee", "Roman uit 2017.", "Volgt een Koreaanse familie over vier generaties in Japan.", "Genomineerd voor de National Book Award."],
      ["The Kite Runner", "Khaled Hosseini", "Debuutroman van Khaled Hosseini uit 2003.", "Speelt zich af in Afghanistan, van de jaren zeventig tot na de opkomst van de Taliban.", "In 2007 verfilmd."],
      ["Commonwealth", "Ann Patchett", "Roman uit 2016.", "Volgt twee samengevoegde gezinnen over vijftig jaar.", "Verspringt tussen meerdere decennia en perspectieven."],
      ["Homegoing", "Yaa Gyasi", "Debuutroman van Yaa Gyasi uit 2016.", "Volgt twee halfzussen en hun nakomelingen, van Ghana tot de Verenigde Staten.", "Elk hoofdstuk volgt een andere generatie."],
      ["Cutting for Stone", "Abraham Verghese", "Roman uit 2009.", "Volgt een tweeling die opgroeit in een ziekenhuis in Ethiopië.", "Stond jarenlang op internationale bestsellerlijsten."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Vriendschap",
    categorieSlug: "romans",
    omschrijving: "Romans waarin vriendschap de centrale relatie in het verhaal vormt.",
    scenePrompt: "two empty chairs facing each other with cups of coffee on a small table, warm friendship atmosphere",
    items: [
      ["The Kite Runner", "Khaled Hosseini", "Debuutroman van Khaled Hosseini uit 2003.", "Draait om de vriendschap tussen twee jongens in Afghanistan.", "In 2007 verfilmd."],
      ["Where the Crawdads Sing", "Delia Owens", "Debuutroman van Delia Owens uit 2018.", "Speelt zich af in de moerassen van North Carolina.", "In 2022 verfilmd."],
      ["Tomorrow, and Tomorrow, and Tomorrow", "Gabrielle Zevin", "Roman van Gabrielle Zevin uit 2022.", "Volgt twee vrienden die samen videogames ontwikkelen over meerdere decennia.", "Werd door meerdere Amerikaanse media uitgeroepen tot boek van het jaar."],
      ["Big Little Lies", "Liane Moriarty", "Roman uit 2014.", "Speelt zich af onder ouders op een Australische basisschool.", "In 2017 bewerkt tot een bekroonde televisieserie."],
      ["Joe Speedboot", "Tommy Wieringa", "Roman van Tommy Wieringa uit 2005.", "Vertelt over de vriendschap tussen de verlamde Frankie en de energieke Joe Speedboot.", "Behoort tot de meest verkochte Nederlandse literaire romans van de jaren 2000."],
      ["Of Mice and Men", "John Steinbeck", "Roman uit 1937.", "Volgt twee zwervende arbeiders tijdens de Grote Depressie.", "Behoort tot de vaste literatuurlijst op scholen in de Verenigde Staten."],
      ["The Secret History", "Donna Tartt", "Debuutroman van Donna Tartt uit 1992.", "Volgt een groep klassieke-talenstudenten die betrokken raken bij een moord.", "Geldt als een van de eerste dark-academia-romans."],
      ["Conversations with Friends", "Sally Rooney", "Debuutroman van Sally Rooney uit 2017.", "Volgt twee bevriende studentes in Dublin.", "In 2022 bewerkt tot een televisieserie."],
      ["Beautiful World, Where Are You", "Sally Rooney", "Roman van Sally Rooney uit 2021.", "Verteld deels via e-mailwisselingen tussen twee vriendinnen.", "Stond bij verschijning direct bovenaan internationale bestsellerlijsten."],
      ["My Brilliant Friend", "Elena Ferrante", "Roman uit 2011, eerste deel van de Napolitaanse romans.", "Volgt een levenslange vriendschap tussen twee vrouwen in Napels.", "Ferrante publiceert al haar werk onder pseudoniem."],
    ],
  },
  {
    titel: "Top 10 Beste Zomerse Romans",
    categorieSlug: "romans",
    omschrijving: "Romans die zich goed lenen voor het strand of de vakantie, vaak met een zomerse setting.",
    scenePrompt: "a beach bag with a novel, sunglasses and a straw hat on golden sand near the sea",
    items: [
      ["Beach Read", "Emily Henry", "Roman uit 2020.", "Twee schrijvers met tegengestelde stijlen dagen elkaar uit tijdens een zomer aan het meer.", "Bracht Emily Henry internationale bekendheid."],
      ["The Seven Husbands of Evelyn Hugo", "Taylor Jenkins Reid", "Roman uit 2017.", "Vertelt het levensverhaal van een fictieve Hollywoodster via haar zeven huwelijken.", "Werd mede populair dankzij het platform TikTok."],
      ["Meet Me at the Lake", "Carley Fortune", "Roman van Carley Fortune uit 2023.", "Speelt zich af rond een familiehotel aan een Canadees meer.", "Wisselt tussen twee verschillende tijdlijnen."],
      ["One Italian Summer", "Rebecca Serle", "Roman van Rebecca Serle uit 2022.", "Speelt zich af aan de Italiaanse Amalfikust.", "Combineert een rouwverwerkingsverhaal met magisch realisme."],
      ["The Guncle", "Steven Rowley", "Roman van Steven Rowley uit 2021.", "Volgt een homoseksuele oom die tijdelijk voor zijn neefje en nichtje zorgt.", "Speelt zich grotendeels af in Palm Springs."],
      ["People We Meet on Vacation", "Emily Henry", "Roman van Emily Henry uit 2021.", "Volgt twee beste vrienden die jaarlijks samen op vakantie gaan.", "Stond wekenlang op de bestsellerlijst van The New York Times."],
      ["The Vacationers", "Emma Straub", "Roman van Emma Straub uit 2014.", "Volgt een Amerikaans gezin tijdens twee weken vakantie op Mallorca.", "Speelt zich grotendeels af binnen één huis."],
      ["Malibu Rising", "Taylor Jenkins Reid", "Roman van Taylor Jenkins Reid uit 2021.", "Speelt zich af tijdens één dag rond een groot zomerfeest in Malibu.", "Vier broers en zussen staan centraal."],
      ["Verity", "Colleen Hoover", "Roman van Colleen Hoover uit 2018.", "Een schrijfster ontdekt het manuscript van een collega met verontrustende bekentenissen.", "Werd mede populair via het platform TikTok."],
      ["Evvie Drake Starts Over", "Linda Holmes", "Debuutroman van Linda Holmes uit 2019.", "Volgt een jonge weduwe die een kamer verhuurt aan een voormalig honkbalprof.", "Speelt zich af in een klein plaatsje in Maine."],
    ],
  },
];

async function main() {
  const { data: gebruiker } = await supabase.from("gebruikers").select("id").eq("gebruikersnaam", "Boekenfun").single();
  const maker = gebruiker;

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

  console.log("\nKlaar! Batch 2 (Thrillers-rest, Fantasy & Sci-fi, Romans) toegevoegd.");
}

main();
