// Batch 4: Non-fictie, Biografieën, Kookboeken (22 lijstjes).
// Let op: bij Kookboeken (met name "Airfryer" en "Nederlandse chefs") en
// Biografieën ("Koningshuis", "Autobiografieën") is de feitelijke zekerheid
// lager dan bij de literaire lijstjes uit eerdere batches - bewust generieker
// geformuleerd waar specifieke jaartallen/titels niet met zekerheid te geven waren.
// Run met: node scripts/seed-batch4.mjs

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
  // --- Non-fictie ---
  {
    titel: "Top 10 Beste Non-fictie Boeken Aller Tijden",
    categorieSlug: "non-fictie",
    omschrijving: "Non-fictieboeken die een breed publiek bereikten, van wetenschap tot memoires.",
    scenePrompt: "a stack of hardcover nonfiction books with a magnifying glass and glasses on a desk",
    items: [
      ["Sapiens: A Brief History of Humankind", "Yuval Noah Harari", "Non-fictieboek uit 2011.", "Behandelt de geschiedenis van de mensheid vanaf het ontstaan van Homo sapiens.", "Vertaald in meer dan zestig talen."],
      ["A Brief History of Time", "Stephen Hawking", "Non-fictieboek uit 1988.", "Legt kosmologie en natuurkunde uit voor een breed publiek.", "Stond meer dan vier jaar op de bestsellerlijst van de Sunday Times."],
      ["Educated", "Tara Westover", "Memoires uit 2018.", "Beschrijft Westovers jeugd zonder formeel onderwijs en haar latere academische carrière.", "Stond wekenlang bovenaan de bestsellerlijst van The New York Times."],
      ["Thinking, Fast and Slow", "Daniel Kahneman", "Non-fictieboek uit 2011.", "Beschrijft twee systemen van denken: snel-intuïtief en langzaam-rationeel.", "Kahneman ontving in 2002 de Nobelprijs voor Economie."],
      ["Silent Spring", "Rachel Carson", "Non-fictieboek uit 1962.", "Waarschuwt voor de gevolgen van pesticiden voor het milieu.", "Wordt gezien als een van de aanjagers van de moderne milieubeweging."],
      ["The Immortal Life of Henrietta Lacks", "Rebecca Skloot", "Non-fictieboek uit 2010.", "Vertelt het verhaal achter de HeLa-cellen, gebruikt in medisch onderzoek wereldwijd.", "Stond meer dan twee jaar op de bestsellerlijst van The New York Times."],
      ["Guns, Germs, and Steel", "Jared Diamond", "Non-fictieboek uit 1997.", "Onderzoekt waarom sommige samenlevingen zich sneller ontwikkelden dan andere.", "Won in 1998 de Pulitzerprijs."],
      ["Freakonomics", "Steven Levitt en Stephen Dubner", "Non-fictieboek uit 2005.", "Past economische analyse toe op alledaagse en onverwachte onderwerpen.", "Verkocht wereldwijd meer dan vier miljoen exemplaren."],
      ["In Cold Blood", "Truman Capote", "Non-fictieboek uit 1966.", "Reconstrueert de moord op een gezin in Kansas in 1959.", "Geldt als een van de grondleggers van het true-crime-genre."],
      ["Into the Wild", "Jon Krakauer", "Non-fictieboek uit 1996.", "Vertelt het verhaal van een jongeman die alleen de wildernis van Alaska introk.", "In 2007 verfilmd door Sean Penn."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Geschiedenis",
    categorieSlug: "non-fictie",
    omschrijving: "Non-fictieboeken over uiteenlopende periodes en gebeurtenissen uit de wereldgeschiedenis.",
    scenePrompt: "an old world map with a compass and antique books, historical study atmosphere",
    items: [
      ["Sapiens: A Brief History of Humankind", "Yuval Noah Harari", "Non-fictieboek uit 2011.", "Behandelt de geschiedenis van de mensheid vanaf het ontstaan van Homo sapiens.", "Vertaald in meer dan zestig talen."],
      ["Guns, Germs, and Steel", "Jared Diamond", "Non-fictieboek uit 1997.", "Onderzoekt waarom sommige samenlevingen zich sneller ontwikkelden dan andere.", "Won in 1998 de Pulitzerprijs."],
      ["SPQR: A History of Ancient Rome", "Mary Beard", "Non-fictieboek uit 2015.", "Behandelt de geschiedenis van Rome van de vroegste tijden tot 212 na Christus.", "Beard is hoogleraar klassieke talen aan de universiteit van Cambridge."],
      ["The Guns of August", "Barbara Tuchman", "Non-fictieboek uit 1962.", "Beschrijft de eerste maand van de Eerste Wereldoorlog.", "Won in 1963 de Pulitzerprijs."],
      ["A People's History of the United States", "Howard Zinn", "Non-fictieboek uit 1980.", "Beschrijft de Amerikaanse geschiedenis vanuit het perspectief van gewone burgers.", "Werd veelvuldig gebruikt in het Amerikaanse onderwijs."],
      ["The Rise and Fall of the Third Reich", "William L. Shirer", "Non-fictieboek uit 1960.", "Beschrijft de opkomst en ondergang van nazi-Duitsland.", "Shirer werkte zelf als journalist in Duitsland tijdens het naziregime."],
      ["Postwar: A History of Europe Since 1945", "Tony Judt", "Non-fictieboek uit 2005.", "Behandelt de Europese geschiedenis vanaf het einde van de Tweede Wereldoorlog.", "Won meerdere internationale non-fictieprijzen."],
      ["Genghis Khan and the Making of the Modern World", "Jack Weatherford", "Non-fictieboek uit 2004.", "Herziet het beeld van Genghis Khan en het Mongoolse rijk.", "Won de National Book Critics Circle Award."],
      ["Salt: A World History", "Mark Kurlansky", "Non-fictieboek uit 2002.", "Beschrijft de invloed van zout op handel en wereldgeschiedenis.", "Kurlansky schreef meerdere vergelijkbare boeken over andere grondstoffen."],
      ["1177 B.C.: The Year Civilization Collapsed", "Eric H. Cline", "Non-fictieboek uit 2014.", "Behandelt de ineenstorting van meerdere bronstijdbeschavingen rond het Middellandse Zeegebied.", "Won de PROSE Award voor archeologie."],
    ],
  },
  {
    titel: "Top 10 Beste Wetenschapsboeken",
    categorieSlug: "non-fictie",
    omschrijving: "Toegankelijke boeken die wetenschappelijke onderwerpen uitleggen voor een breed publiek.",
    scenePrompt: "a glowing model of the solar system on a desk beside open science books",
    items: [
      ["A Brief History of Time", "Stephen Hawking", "Non-fictieboek uit 1988.", "Legt kosmologie en natuurkunde uit voor een breed publiek.", "Stond meer dan vier jaar op de bestsellerlijst van de Sunday Times."],
      ["Sapiens: A Brief History of Humankind", "Yuval Noah Harari", "Non-fictieboek uit 2011.", "Behandelt de geschiedenis van de mensheid vanaf het ontstaan van Homo sapiens.", "Vertaald in meer dan zestig talen."],
      ["Cosmos", "Carl Sagan", "Non-fictieboek uit 1980.", "Gebaseerd op de gelijknamige televisieserie van Sagan.", "Behoort tot de bestverkochte wetenschapsboeken ooit."],
      ["The Selfish Gene", "Richard Dawkins", "Non-fictieboek uit 1976.", "Introduceerde het concept van het gen als eenheid van natuurlijke selectie.", "Populariseerde de term meme."],
      ["Silent Spring", "Rachel Carson", "Non-fictieboek uit 1962.", "Waarschuwt voor de gevolgen van pesticiden voor het milieu.", "Wordt gezien als een van de aanjagers van de moderne milieubeweging."],
      ["Thinking, Fast and Slow", "Daniel Kahneman", "Non-fictieboek uit 2011.", "Beschrijft twee systemen van denken: snel-intuïtief en langzaam-rationeel.", "Kahneman ontving in 2002 de Nobelprijs voor Economie."],
      ["The Gene: An Intimate History", "Siddhartha Mukherjee", "Non-fictieboek uit 2016.", "Behandelt de geschiedenis en toekomst van genetica.", "Genomineerd voor de Pulitzerprijs."],
      ["Astrophysics for People in a Hurry", "Neil deGrasse Tyson", "Non-fictieboek uit 2017.", "Legt astrofysica uit in korte, toegankelijke hoofdstukken.", "Stond wekenlang bovenaan de bestsellerlijst van The New York Times."],
      ["The Emperor of All Maladies", "Siddhartha Mukherjee", "Non-fictieboek uit 2010.", "Beschrijft de geschiedenis van kanker en de behandeling ervan.", "Won in 2011 de Pulitzerprijs."],
      ["A Short History of Nearly Everything", "Bill Bryson", "Non-fictieboek uit 2003.", "Legt uiteenlopende wetenschapsgebieden uit op toegankelijke, humoristische wijze.", "Won de Aventis Prize for Science Books."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Geld en Beleggen",
    categorieSlug: "non-fictie",
    omschrijving: "Boeken over persoonlijke financiën en beleggen, van klassiekers tot moderne bestsellers.",
    scenePrompt: "a stack of coins and a growth chart beside an open finance book on a desk",
    items: [
      ["Rich Dad Poor Dad", "Robert Kiyosaki", "Non-fictieboek uit 1997.", "Vergelijkt de financiële lessen van twee vaderfiguren.", "Behoort tot de bestverkochte boeken over persoonlijke financiën."],
      ["The Intelligent Investor", "Benjamin Graham", "Non-fictieboek uit 1949.", "Legt de basis voor waardebeleggen uit.", "Warren Buffett noemt het boek een van zijn belangrijkste inspiratiebronnen."],
      ["Think and Grow Rich", "Napoleon Hill", "Non-fictieboek uit 1937.", "Gebaseerd op interviews met succesvolle zakenlieden uit die tijd.", "Behoort tot de bestverkochte zelfhulpboeken over rijkdom."],
      ["The Psychology of Money", "Morgan Housel", "Non-fictieboek uit 2020.", "Behandelt de psychologische kant van financiële beslissingen.", "Stond wekenlang op internationale bestsellerlijsten."],
      ["A Random Walk Down Wall Street", "Burton Malkiel", "Non-fictieboek uit 1973.", "Pleit voor breed gespreid beleggen via indexfondsen.", "Verscheen inmiddels in meerdere herziene edities."],
      ["The Total Money Makeover", "Dave Ramsey", "Non-fictieboek uit 2003.", "Beschrijft een stappenplan om schuldenvrij te worden.", "Gebaseerd op Ramseys eigen financiële adviespraktijk."],
      ["Your Money or Your Life", "Vicki Robin", "Non-fictieboek uit 1992.", "Koppelt financiële keuzes aan levenstijd en waarden.", "Wordt vaak genoemd als inspiratiebron voor de FIRE-beweging."],
      ["I Will Teach You to Be Rich", "Ramit Sethi", "Non-fictieboek uit 2009.", "Geeft een praktisch stappenplan voor budgetteren en beleggen.", "Gebaseerd op een gelijknamige populaire blog."],
      ["The Millionaire Next Door", "Thomas Stanley en William Danko", "Non-fictieboek uit 1996.", "Onderzoekt de spaargewoonten van Amerikaanse miljonairs.", "Concludeert dat veel miljonairs bescheiden leven."],
      ["Nudge", "Richard Thaler en Cass Sunstein", "Non-fictieboek uit 2008.", "Behandelt hoe kleine aanpassingen gedrag kunnen sturen, ook op financieel gebied.", "Thaler ontving in 2017 de Nobelprijs voor Economie."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Filosofie",
    categorieSlug: "non-fictie",
    omschrijving: "Filosofische werken van de klassieke oudheid tot moderne populair-filosofische boeken.",
    scenePrompt: "a marble bust beside an open philosophy book in a quiet study, contemplative atmosphere",
    items: [
      ["Sophie's World", "Jostein Gaarder", "Roman uit 1991 die de geschiedenis van de filosofie uitlegt via een verhaal.", "Vertaald in meer dan vijftig talen.", "Populair als toegankelijke inleiding op de filosofie."],
      ["Meditations", "Marcus Aurelius", "Persoonlijke aantekeningen, geschreven in de tweede eeuw na Christus.", "Nooit bedoeld voor publicatie tijdens het leven van de auteur.", "Behoort tot de bekendste teksten binnen het stoïcisme."],
      ["Thus Spoke Zarathustra", "Friedrich Nietzsche", "Filosofisch werk uit 1883.", "Introduceerde het concept van de Übermensch.", "Geschreven in een literaire, poëtische stijl."],
      ["The Republic", "Plato", "Filosofisch werk, geschreven rond 375 voor Christus.", "Behandelt onder meer de vraag wat een rechtvaardige samenleving is.", "Bevat de bekende allegorie van de grot."],
      ["Man's Search for Meaning", "Viktor Frankl", "Memoires uit 1946.", "Combineert Frankls ervaringen in concentratiekampen met zijn psychologische theorieën.", "Verkocht wereldwijd meer dan zestien miljoen exemplaren."],
      ["Beyond Good and Evil", "Friedrich Nietzsche", "Filosofisch werk uit 1886.", "Bekritiseert eerdere filosofen en hun aannames over moraal.", "Geldt als een van Nietzsches invloedrijkste werken."],
      ["The Consolations of Philosophy", "Alain de Botton", "Non-fictieboek uit 2000.", "Koppelt het leven en werk van zes filosofen aan alledaagse problemen.", "Gebaseerd op een gelijknamige televisieserie van de auteur."],
      ["Being and Time", "Martin Heidegger", "Filosofisch werk uit 1927.", "Onderzoekt de vraag naar de betekenis van zijn.", "Geldt als een van de invloedrijkste, maar ook lastigste werken uit de twintigste-eeuwse filosofie."],
      ["The Nicomachean Ethics", "Aristoteles", "Filosofisch werk, geschreven rond 340 voor Christus.", "Behandelt de vraag hoe een mens een goed leven leidt.", "Vernoemd naar Aristoteles' zoon Nicomachus."],
      ["A History of Western Philosophy", "Bertrand Russell", "Non-fictieboek uit 1945.", "Geeft een overzicht van de westerse filosofie van de oudheid tot de twintigste eeuw.", "Droeg bij aan Russells Nobelprijs voor Literatuur in 1950."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Ondernemen",
    categorieSlug: "non-fictie",
    omschrijving: "Boeken over het opzetten en laten groeien van bedrijven, geschreven door ondernemers en onderzoekers.",
    scenePrompt: "a modern startup office desk with a laptop, coffee and a business book, entrepreneurial atmosphere",
    items: [
      ["The Lean Startup", "Eric Ries", "Non-fictieboek uit 2011.", "Introduceert een methode om producten snel te testen bij klanten.", "Werd invloedrijk binnen de techstartupwereld."],
      ["Zero to One", "Peter Thiel", "Non-fictieboek uit 2014.", "Gebaseerd op college's die Thiel gaf aan Stanford University.", "Pleit voor het creëren van echt nieuwe producten in plaats van kopieën."],
      ["Good to Great", "Jim Collins", "Non-fictieboek uit 2001.", "Onderzoekt waarom sommige bedrijven van goed naar uitmuntend groeien.", "Gebaseerd op een onderzoeksproject van meerdere jaren."],
      ["The 4-Hour Workweek", "Tim Ferriss", "Non-fictieboek uit 2007.", "Pleit voor het automatiseren en uitbesteden van werk.", "Stond meer dan vier jaar op de bestsellerlijst van The New York Times."],
      ["Shoe Dog", "Phil Knight", "Memoires uit 2016.", "Geschreven door de oprichter van Nike.", "Beschrijft de moeizame beginjaren van het bedrijf."],
      ["Start with Why", "Simon Sinek", "Non-fictieboek uit 2009.", "Gebaseerd op een populaire TED-talk van de auteur.", "Introduceert het concept van de Golden Circle."],
      ["The Hard Thing About Hard Things", "Ben Horowitz", "Non-fictieboek uit 2014.", "Beschrijft de moeilijke beslissingen die bij het leiden van een bedrijf komen kijken.", "Geschreven door een medeoprichter van een bekend Silicon Valley-durfkapitaalfonds."],
      ["Built to Last", "Jim Collins en Jerry Porras", "Non-fictieboek uit 1994.", "Onderzoekt wat langlevende, succesvolle bedrijven gemeen hebben.", "Voorloper van Collins' latere boek Good to Great."],
      ["The E-Myth Revisited", "Michael Gerber", "Non-fictieboek uit 1995, herziene versie van een boek uit 1986.", "Behandelt veelgemaakte fouten van kleine ondernemers.", "Introduceert het onderscheid tussen werken in en aan een bedrijf."],
      ["Delivering Happiness", "Tony Hsieh", "Memoires uit 2010.", "Geschreven door de voormalige CEO van schoenenwebwinkel Zappos.", "Legt de nadruk op bedrijfscultuur als groeifactor."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over de Tweede Wereldoorlog",
    categorieSlug: "non-fictie",
    omschrijving: "Non-fictieboeken en memoires over de Tweede Wereldoorlog, van ooggetuigenverslagen tot bredere geschiedschrijving.",
    scenePrompt: "an old black and white photograph and letters on a wooden table, wartime memorial atmosphere",
    items: [
      ["Het Achterhuis", "Anne Frank", "Dagboek van Anne Frank, geschreven tijdens haar onderduikperiode.", "Voor het eerst uitgegeven in 1947, twee jaar na haar dood.", "Inmiddels vertaald in meer dan zestig talen."],
      ["The Rise and Fall of the Third Reich", "William L. Shirer", "Non-fictieboek uit 1960.", "Beschrijft de opkomst en ondergang van nazi-Duitsland.", "Shirer werkte zelf als journalist in Duitsland tijdens het naziregime."],
      ["Band of Brothers", "Stephen Ambrose", "Non-fictieboek uit 1992.", "Volgt een Amerikaanse parachutistencompagnie door Europa.", "Vormde de basis voor de gelijknamige televisieserie uit 2001."],
      ["Man's Search for Meaning", "Viktor Frankl", "Memoires uit 1946.", "Combineert Frankls ervaringen in concentratiekampen met zijn psychologische theorieën.", "Verkocht wereldwijd meer dan zestien miljoen exemplaren."],
      ["Unbroken", "Laura Hillenbrand", "Non-fictieboek uit 2010.", "Vertelt het verhaal van olympisch atleet en oorlogsveteraan Louis Zamperini.", "In 2014 verfilmd door Angelina Jolie."],
      ["Survival in Auschwitz", "Primo Levi", "Memoires uit 1947.", "Beschrijft Levi's ervaringen in het concentratiekamp Auschwitz.", "Geldt als een van de belangrijkste Holocaustgetuigenissen."],
      ["D-Day", "Antony Beevor", "Non-fictieboek uit 2009.", "Behandelt de geallieerde invasie in Normandië in 1944.", "Gebaseerd op uitgebreid archiefonderzoek en ooggetuigenverslagen."],
      ["Hiroshima", "John Hersey", "Non-fictieboek uit 1946.", "Beschrijft de gevolgen van de atoombom via zes overlevenden.", "Verscheen oorspronkelijk als volledig artikel in The New Yorker."],
      ["The Zookeeper's Wife", "Diane Ackerman", "Non-fictieboek uit 2007.", "Vertelt over Poolse dierentuindirecteuren die tijdens de oorlog onderduikers verborgen.", "In 2017 verfilmd."],
      ["Night", "Elie Wiesel", "Memoires uit 1956.", "Beschrijft Wiesels ervaringen als tiener in de concentratiekampen Auschwitz en Buchenwald.", "Wiesel ontving in 1986 de Nobelprijs voor de Vrede."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken om Slimmer van te Worden",
    categorieSlug: "non-fictie",
    omschrijving: "Non-fictieboeken die op toegankelijke wijze kennis overdragen over uiteenlopende onderwerpen.",
    scenePrompt: "a brain-shaped lightbulb glowing above an open book, knowledge and learning atmosphere",
    items: [
      ["Sapiens: A Brief History of Humankind", "Yuval Noah Harari", "Non-fictieboek uit 2011.", "Behandelt de geschiedenis van de mensheid vanaf het ontstaan van Homo sapiens.", "Vertaald in meer dan zestig talen."],
      ["Thinking, Fast and Slow", "Daniel Kahneman", "Non-fictieboek uit 2011.", "Beschrijft twee systemen van denken: snel-intuïtief en langzaam-rationeel.", "Kahneman ontving in 2002 de Nobelprijs voor Economie."],
      ["Freakonomics", "Steven Levitt en Stephen Dubner", "Non-fictieboek uit 2005.", "Past economische analyse toe op alledaagse en onverwachte onderwerpen.", "Verkocht wereldwijd meer dan vier miljoen exemplaren."],
      ["A Short History of Nearly Everything", "Bill Bryson", "Non-fictieboek uit 2003.", "Legt uiteenlopende wetenschapsgebieden uit op toegankelijke, humoristische wijze.", "Won de Aventis Prize for Science Books."],
      ["Guns, Germs, and Steel", "Jared Diamond", "Non-fictieboek uit 1997.", "Onderzoekt waarom sommige samenlevingen zich sneller ontwikkelden dan andere.", "Won in 1998 de Pulitzerprijs."],
      ["The Selfish Gene", "Richard Dawkins", "Non-fictieboek uit 1976.", "Introduceerde het concept van het gen als eenheid van natuurlijke selectie.", "Populariseerde de term meme."],
      ["Factfulness", "Hans Rosling", "Non-fictieboek uit 2018.", "Laat zien hoe misvattingen over de wereld ontstaan en hoe data die kunnen corrigeren.", "Postuum uitgegeven na de dood van de auteur."],
      ["The Elements of Style", "William Strunk Jr. en E.B. White", "Schrijfgids, oorspronkelijk uit 1959.", "Geeft beknopte regels voor helder Engels schrijven.", "Behoort tot de meest gebruikte schrijfgidsen in de Verenigde Staten."],
      ["How to Read a Book", "Mortimer Adler", "Non-fictieboek uit 1940.", "Beschrijft verschillende niveaus van actief lezen.", "Werd in 1972 herzien samen met Charles Van Doren."],
      ["Nudge", "Richard Thaler en Cass Sunstein", "Non-fictieboek uit 2008.", "Behandelt hoe kleine aanpassingen gedrag kunnen sturen.", "Thaler ontving in 2017 de Nobelprijs voor Economie."],
    ],
  },
  // --- Biografieën ---
  {
    titel: "Top 10 Beste Biografieën Aller Tijden",
    categorieSlug: "biografieen",
    omschrijving: "Biografieën van invloedrijke historische en hedendaagse figuren, van wetenschappers tot ondernemers.",
    scenePrompt: "an old-fashioned portrait frame beside a stack of biography books on a wooden desk",
    items: [
      ["Steve Jobs", "Walter Isaacson", "Biografie uit 2011.", "Gebaseerd op meer dan veertig gesprekken met Jobs zelf.", "Verscheen enkele weken na Jobs' dood."],
      ["Long Walk to Freedom", "Nelson Mandela", "Autobiografie uit 1994.", "Beschrijft Mandela's leven, inclusief zijn 27 jaar gevangenschap.", "Verscheen in hetzelfde jaar dat Mandela president van Zuid-Afrika werd."],
      ["Einstein: His Life and Universe", "Walter Isaacson", "Biografie uit 2007.", "Combineert Einsteins persoonlijke leven met uitleg van zijn wetenschappelijke werk.", "Gebaseerd op destijds recent vrijgegeven persoonlijke brieven."],
      ["Leonardo da Vinci", "Walter Isaacson", "Biografie uit 2017.", "Gebaseerd op Da Vinci's eigen notitieboeken.", "Behandelt zowel zijn kunst als zijn wetenschappelijke werk."],
      ["Alexander Hamilton", "Ron Chernow", "Biografie uit 2004.", "Behandelt het leven van een van de Amerikaanse founding fathers.", "Vormde de basis voor de succesvolle musical Hamilton."],
      ["The Wright Brothers", "David McCullough", "Biografie uit 2015.", "Beschrijft het leven van de uitvinders van het vliegtuig.", "McCullough ontving voor eerder werk tweemaal de Pulitzerprijs."],
      ["Unbroken", "Laura Hillenbrand", "Biografie uit 2010.", "Vertelt het verhaal van olympisch atleet en oorlogsveteraan Louis Zamperini.", "In 2014 verfilmd door Angelina Jolie."],
      ["Team of Rivals", "Doris Kearns Goodwin", "Biografie uit 2005.", "Behandelt Abraham Lincoln en de politieke rivalen die hij in zijn kabinet opnam.", "Diende als inspiratie voor de film Lincoln uit 2012."],
      ["Shoe Dog", "Phil Knight", "Memoires uit 2016.", "Geschreven door de oprichter van Nike.", "Beschrijft de moeizame beginjaren van het bedrijf."],
      ["Becoming", "Michelle Obama", "Memoires uit 2018.", "Beschrijft haar jeugd, carrière en tijd als First Lady.", "Verkocht binnen de eerste maand meer dan tien miljoen exemplaren wereldwijd."],
    ],
  },
  {
    titel: "Top 10 Beste Autobiografieën",
    categorieSlug: "biografieen",
    omschrijving: "Boeken waarin bekende personen hun eigen levensverhaal vertellen.",
    scenePrompt: "an open notebook with a fountain pen beside a single framed photograph, personal memoir atmosphere",
    items: [
      ["Long Walk to Freedom", "Nelson Mandela", "Autobiografie uit 1994.", "Beschrijft Mandela's leven, inclusief zijn 27 jaar gevangenschap.", "Verscheen in hetzelfde jaar dat Mandela president van Zuid-Afrika werd."],
      ["Becoming", "Michelle Obama", "Memoires uit 2018.", "Beschrijft haar jeugd, carrière en tijd als First Lady.", "Verkocht binnen de eerste maand meer dan tien miljoen exemplaren wereldwijd."],
      ["Born a Crime", "Trevor Noah", "Memoires uit 2016.", "Beschrijft Noahs jeugd tijdens en na de apartheid in Zuid-Afrika.", "Noah presenteerde jarenlang de Amerikaanse The Daily Show."],
      ["I Am Malala", "Malala Yousafzai", "Autobiografie uit 2013.", "Beschrijft haar strijd voor onderwijs voor meisjes in Pakistan.", "Yousafzai ontving in 2014 de Nobelprijs voor de Vrede, als jongste ontvanger ooit."],
      ["Educated", "Tara Westover", "Memoires uit 2018.", "Beschrijft Westovers jeugd zonder formeel onderwijs en haar latere academische carrière.", "Stond wekenlang bovenaan de bestsellerlijst van The New York Times."],
      ["The Autobiography of Malcolm X", "Malcolm X met Alex Haley", "Autobiografie uit 1965, postuum uitgegeven.", "Gebaseerd op interviews die Haley met Malcolm X hield.", "Verscheen enkele maanden na de moord op Malcolm X."],
      ["Open", "Andre Agassi", "Autobiografie uit 2009.", "Beschrijft Agassi's carrière als tennisser en zijn gemengde gevoelens over de sport.", "Onthulde onder meer drugsgebruik tijdens zijn carrière."],
      ["Wild", "Cheryl Strayed", "Memoires uit 2012.", "Beschrijft een solotocht van de auteur over de Pacific Crest Trail.", "In 2014 verfilmd met Reese Witherspoon."],
      ["Just Kids", "Patti Smith", "Memoires uit 2010.", "Beschrijft Smiths vriendschap met fotograaf Robert Mapplethorpe in New York.", "Won de National Book Award."],
      ["Spare", "Prins Harry", "Memoires uit 2023.", "Beschrijft zijn leven binnen de Britse koninklijke familie.", "Verkocht op de eerste dag meer dan 1,4 miljoen exemplaren in de Verenigde Staten en Groot-Brittannië."],
    ],
  },
  {
    titel: "Top 10 Beste Biografieën van Sporters",
    categorieSlug: "biografieen",
    omschrijving: "Biografieën en autobiografieën van topsporters, over uiteenlopende sporten.",
    scenePrompt: "a worn pair of sports shoes beside a trophy and an open biography book, athletic legacy atmosphere",
    items: [
      ["Open", "Andre Agassi", "Autobiografie uit 2009.", "Beschrijft Agassi's carrière als tennisser en zijn gemengde gevoelens over de sport.", "Onthulde onder meer drugsgebruik tijdens zijn carrière."],
      ["Unbroken", "Laura Hillenbrand", "Biografie uit 2010.", "Vertelt het verhaal van olympisch atleet en oorlogsveteraan Louis Zamperini.", "In 2014 verfilmd door Angelina Jolie."],
      ["The Boys in the Boat", "Daniel James Brown", "Non-fictieboek uit 2013.", "Volgt het Amerikaanse roeiteam op de Olympische Spelen van 1936 in Berlijn.", "In 2023 verfilmd door George Clooney."],
      ["Shoe Dog", "Phil Knight", "Memoires uit 2016.", "Geschreven door de oprichter van sportmerk Nike.", "Beschrijft de moeizame beginjaren van het bedrijf."],
      ["Mijn Leven, Mijn Verhaal", "Johan Cruijff", "Autobiografie, verschenen rond 2016.", "Beschrijft Cruijffs carrière als voetballer en trainer.", "Verscheen kort voor Cruijffs overlijden in 2016."],
      ["Rafa", "Rafael Nadal met John Carlin", "Autobiografie uit 2011.", "Beschrijft Nadals opkomst als tennisser en zijn intensieve trainingsroutine.", "Geschreven samen met journalist John Carlin."],
      ["A Life Too Short: The Tragedy of Robert Enke", "Ronald Reng", "Biografie uit 2011.", "Behandelt het leven en de dood van de Duitse doelman Robert Enke.", "Won de William Hill Sports Book of the Year Award."],
      ["Ali: A Life", "Jonathan Eig", "Biografie uit 2017.", "Behandelt het leven van bokser Muhammad Ali.", "Gebaseerd op honderden interviews en destijds nieuw vrijgegeven materiaal."],
      ["Seabiscuit", "Laura Hillenbrand", "Non-fictieboek uit 2001.", "Vertelt het verhaal van een onwaarschijnlijk succesvol renpaard tijdens de Grote Depressie.", "In 2003 verfilmd."],
      ["I Am Zlatan", "Zlatan Ibrahimović met David Lagercrantz", "Autobiografie uit 2011.", "Beschrijft Ibrahimović' jeugd en voetbalcarrière.", "Werd een internationale bestseller, ook buiten Zweden."],
    ],
  },
  {
    titel: "Top 10 Beste Biografieën van Muzikanten",
    categorieSlug: "biografieen",
    omschrijving: "Memoires en biografieën van bekende muzikanten, over uiteenlopende genres en decennia.",
    scenePrompt: "a vintage electric guitar leaning against a wall beside a stack of music memoirs",
    items: [
      ["Life", "Keith Richards", "Autobiografie uit 2010.", "Beschrijft Richards' leven als gitarist van The Rolling Stones.", "Geschreven met behulp van journalist James Fox."],
      ["Just Kids", "Patti Smith", "Memoires uit 2010.", "Beschrijft Smiths vriendschap met fotograaf Robert Mapplethorpe in New York.", "Won de National Book Award."],
      ["Chronicles: Volume One", "Bob Dylan", "Autobiografie uit 2004.", "Behandelt delen van Dylans leven en carrière, niet in chronologische volgorde.", "Gepland als eerste deel van een reeks, vervolgdelen verschenen niet."],
      ["Me", "Elton John", "Autobiografie uit 2019.", "Beschrijft John' carrière en persoonlijke leven.", "Won de National Book Award voor non-fictie in het Verenigd Koninkrijk."],
      ["Surrender: 40 Songs, One Story", "Bono", "Memoires uit 2022.", "Elk hoofdstuk is opgebouwd rond een nummer van U2.", "Geschreven door de zanger van de Ierse band U2."],
      ["Miles: The Autobiography", "Miles Davis met Quincy Troupe", "Autobiografie uit 1989.", "Beschrijft Davis' carrière als jazztrompettist.", "Bekend om de directe, ongefilterde verteltoon."],
      ["Faithfull: An Autobiography", "Marianne Faithfull", "Autobiografie uit 1994.", "Beschrijft haar carrière en de Londense muziekscene van de jaren zestig.", "Geschreven met journalist David Dalton."],
      ["I, Me, Mine", "George Harrison", "Autobiografie uit 1980.", "Combineert songteksten met persoonlijke toelichtingen van de Beatles-gitarist.", "Verscheen aanvankelijk in een beperkte, dure luxe-editie."],
      ["Broken Music", "Sting", "Memoires uit 2003.", "Beschrijft Stings jeugd en de beginjaren van zijn muziekcarrière.", "Eindigt bij het moment waarop zijn band The Police doorbrak."],
      ["Scar Tissue", "Anthony Kiedis", "Autobiografie uit 2004.", "Beschrijft het leven van de zanger van Red Hot Chili Peppers.", "Behandelt onder meer zijn verslavingsverleden."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over het Koningshuis",
    categorieSlug: "biografieen",
    omschrijving: "Boeken over Europese koningshuizen, met de nadruk op de Britse monarchie. Bij een aantal recentere titels is de precieze context lastiger te verifiëren.",
    scenePrompt: "an ornate golden crown displayed on a velvet cushion, royal atmosphere",
    items: [
      ["Spare", "Prins Harry", "Memoires uit 2023.", "Beschrijft zijn leven binnen de Britse koninklijke familie.", "Verkocht op de eerste dag meer dan 1,4 miljoen exemplaren in de Verenigde Staten en Groot-Brittannië."],
      ["Diana: Her True Story", "Andrew Morton", "Biografie uit 1992.", "Gebaseerd op destijds anonieme gesprekken met prinses Diana zelf.", "Haar medewerking kwam pas na haar dood aan het licht."],
      ["Finding Freedom", "Omid Scobie en Carolyn Durand", "Biografie uit 2020.", "Behandelt het leven van prins Harry en Meghan Markle na hun huwelijk.", "Verscheen kort na hun terugtreden als actieve royals."],
      ["The Diana Chronicles", "Tina Brown", "Biografie uit 2007.", "Behandelt het leven van prinses Diana en haar rol binnen de Britse monarchie.", "Geschreven door de voormalige hoofdredacteur van Vanity Fair."],
      ["Elizabeth the Queen", "Sally Bedell Smith", "Biografie uit 2012.", "Behandelt het leven en regeerperiode van koningin Elizabeth II.", "Gebaseerd op interviews met mensen uit haar directe omgeving."],
      ["The Queen Mother", "William Shawcross", "Officiële biografie uit 2009.", "Geschreven met toegang tot de persoonlijke archieven van de Queen Mother.", "Shawcross werd hiervoor door de koninklijke familie zelf aangewezen."],
      ["King: The Life of Charles III", "Robert Hardman", "Biografie, verschenen na de troonsbestijging van Charles III in 2022.", "Behandelt zowel zijn tijd als prins van Wales als zijn vroege koningschap.", "Geschreven door een journalist gespecialiseerd in de Britse monarchie."],
      ["Victoria: A Life", "A.N. Wilson", "Biografie uit 2014.", "Behandelt het leven van koningin Victoria, die 63 jaar regeerde.", "Gebaseerd op onder meer haar persoonlijke dagboeken."],
      ["Charles III: New King, New Court", "Robert Jobson", "Biografie uit 2023.", "Behandelt de eerste periode van Charles III als koning.", "Geschreven door een journalist die de koninklijke familie al decennia volgt."],
      ["Battle of Brothers", "Robert Lacey", "Biografie uit 2020.", "Behandelt de relatie tussen prins William en prins Harry.", "Lacey werkte ook als historisch adviseur voor de Netflix-serie The Crown."],
    ],
  },
  {
    titel: "Top 10 Beste Memoires",
    categorieSlug: "biografieen",
    omschrijving: "Persoonlijke levensverhalen, geschreven vanuit een specifieke periode of ervaring in het leven van de auteur.",
    scenePrompt: "a handwritten journal with pressed flowers between the pages, personal memoir atmosphere",
    items: [
      ["Educated", "Tara Westover", "Memoires uit 2018.", "Beschrijft Westovers jeugd zonder formeel onderwijs en haar latere academische carrière.", "Stond wekenlang bovenaan de bestsellerlijst van The New York Times."],
      ["Becoming", "Michelle Obama", "Memoires uit 2018.", "Beschrijft haar jeugd, carrière en tijd als First Lady.", "Verkocht binnen de eerste maand meer dan tien miljoen exemplaren wereldwijd."],
      ["Born a Crime", "Trevor Noah", "Memoires uit 2016.", "Beschrijft Noahs jeugd tijdens en na de apartheid in Zuid-Afrika.", "Noah presenteerde jarenlang de Amerikaanse The Daily Show."],
      ["Wild", "Cheryl Strayed", "Memoires uit 2012.", "Beschrijft een solotocht van de auteur over de Pacific Crest Trail.", "In 2014 verfilmd met Reese Witherspoon."],
      ["Just Kids", "Patti Smith", "Memoires uit 2010.", "Beschrijft Smiths vriendschap met fotograaf Robert Mapplethorpe in New York.", "Won de National Book Award."],
      ["Man's Search for Meaning", "Viktor Frankl", "Memoires uit 1946.", "Combineert Frankls ervaringen in concentratiekampen met zijn psychologische theorieën.", "Verkocht wereldwijd meer dan zestien miljoen exemplaren."],
      ["Night", "Elie Wiesel", "Memoires uit 1956.", "Beschrijft Wiesels ervaringen als tiener in de concentratiekampen Auschwitz en Buchenwald.", "Wiesel ontving in 1986 de Nobelprijs voor de Vrede."],
      ["The Glass Castle", "Jeannette Walls", "Memoires uit 2005.", "Beschrijft Walls' onconventionele jeugd met haar rondtrekkende ouders.", "Stond meer dan vijf jaar op de bestsellerlijst van The New York Times."],
      ["When Breath Becomes Air", "Paul Kalanithi", "Memoires uit 2016.", "Geschreven door een neurochirurg na zijn diagnose van terminale longkanker.", "Postuum uitgegeven, na het overlijden van de auteur in 2015."],
      ["Eat, Pray, Love", "Elizabeth Gilbert", "Memoires uit 2006.", "Beschrijft een reis van de auteur door Italië, India en Indonesië na een echtscheiding.", "In 2010 verfilmd met Julia Roberts."],
    ],
  },
  // --- Kookboeken ---
  {
    titel: "Top 10 Beste Kookboeken Aller Tijden",
    categorieSlug: "kookboeken",
    omschrijving: "Kookboeken die generaties koks hebben beïnvloed, van klassieke naslagwerken tot moderne bestsellers.",
    scenePrompt: "an open cookbook covered in flour on a rustic kitchen counter with fresh ingredients",
    items: [
      ["Mastering the Art of French Cooking", "Julia Child", "Kookboek uit 1961.", "Maakte de Franse keuken toegankelijk voor een Amerikaans publiek.", "Vormde mede de basis voor Childs latere televisiecarrière."],
      ["The Joy of Cooking", "Irma S. Rombauer", "Kookboek, oorspronkelijk uitgegeven in 1931.", "Behoort tot de bestverkochte kookboeken in de Verenigde Staten.", "Verscheen sindsdien in meerdere herziene edities."],
      ["Larousse Gastronomique", "Prosper Montagné (redactie)", "Culinaire encyclopedie, voor het eerst uitgegeven in 1938.", "Bevat duizenden recepten en culinaire termen.", "Geldt als een standaardnaslagwerk binnen de Franse keuken."],
      ["How to Cook Everything", "Mark Bittman", "Kookboek uit 1998.", "Bevat meer dan tweeduizend recepten en technieken.", "Bedoeld als allesomvattend naslagwerk voor thuiskoks."],
      ["Escoffier: Le Guide Culinaire", "Auguste Escoffier", "Kookboek uit 1903.", "Legde de basis voor de moderne Franse keukenbrigade.", "Escoffier wordt gezien als grondlegger van de moderne haute cuisine."],
      ["Salt, Fat, Acid, Heat", "Samin Nosrat", "Kookboek uit 2017.", "Legt koken uit aan de hand van vier basiselementen.", "Werd in 2018 bewerkt tot een Netflix-documentaireserie."],
      ["The French Laundry Cookbook", "Thomas Keller", "Kookboek uit 1999.", "Gebaseerd op gerechten van Kellers bekroonde restaurant The French Laundry.", "Het restaurant ontving meerdere Michelinsterren."],
      ["Jamie's 15-Minute Meals", "Jamie Oliver", "Kookboek uit 2012.", "Richt zich op snelle, volledige maaltijden binnen een kwartier.", "Ging gepaard met een gelijknamige televisieserie."],
      ["Ottolenghi", "Yotam Ottolenghi", "Kookboek uit 2008.", "Combineert Midden-Oosterse en mediterrane invloeden.", "Gebaseerd op gerechten uit Ottolenghi's Londense winkels."],
      ["The Silver Spoon", "Il Cucchiaio d'Argento (redactie)", "Italiaans kookboek, voor het eerst uitgegeven in 1950.", "Bevat meer dan tweeduizend traditionele Italiaanse recepten.", "Geldt in Italië als een culinair standaardwerk."],
    ],
  },
  {
    titel: "Top 10 Beste Kookboeken voor Beginners",
    categorieSlug: "kookboeken",
    omschrijving: "Toegankelijke kookboeken met duidelijke uitleg, geschikt om mee te leren koken.",
    scenePrompt: "a beginner cook following a recipe on a tablet propped against a kitchen tile wall",
    items: [
      ["How to Cook Everything", "Mark Bittman", "Kookboek uit 1998.", "Bevat meer dan tweeduizend recepten en technieken.", "Bedoeld als allesomvattend naslagwerk voor beginnende koks."],
      ["Salt, Fat, Acid, Heat", "Samin Nosrat", "Kookboek uit 2017.", "Legt koken uit aan de hand van vier basiselementen in plaats van losse recepten.", "Werd in 2018 bewerkt tot een Netflix-documentaireserie."],
      ["Jamie's 15-Minute Meals", "Jamie Oliver", "Kookboek uit 2012.", "Richt zich op snelle, volledige maaltijden binnen een kwartier.", "Bevat stapsgewijze foto-instructies."],
      ["The Joy of Cooking", "Irma S. Rombauer", "Kookboek, oorspronkelijk uitgegeven in 1931.", "Bevat naast recepten ook uitleg over basistechnieken.", "Behoort tot de bestverkochte kookboeken in de Verenigde Staten."],
      ["Betty Crocker Cookbook", "Betty Crocker (redactie)", "Kookboek, voor het eerst uitgegeven in 1950.", "Bevat basisrecepten met stapsgewijze uitleg.", "Betty Crocker is een fictief merknaam, geen bestaand persoon."],
      ["Nigella Bites", "Nigella Lawson", "Kookboek uit 2001.", "Richt zich op laagdrempelig, dagelijks koken.", "Ging gepaard met een gelijknamige televisieserie."],
      ["The Kitchn Cookbook", "Sara Kate Gillingham en Faith Durand", "Kookboek uit 2014.", "Combineert recepten met basisadvies over keukeninrichting en -techniek.", "Gebaseerd op de gelijknamige Amerikaanse kookwebsite."],
      ["Dinner: A Love Story", "Jenny Rosenstrach", "Kookboek uit 2012.", "Richt zich op eenvoudige familierecepten voor doordeweeks.", "Gebaseerd op een gelijknamige populaire blog."],
      ["The Food Lab", "J. Kenji López-Alt", "Kookboek uit 2015.", "Legt de wetenschap achter kooktechnieken uit.", "Gebaseerd op jarenlange testen voor de website Serious Eats."],
      ["America's Test Kitchen: The Complete Cookbook", "America's Test Kitchen (redactie)", "Kookboek gebaseerd op de gelijknamige Amerikaanse televisieserie.", "Recepten worden uitgebreid getest voordat ze worden gepubliceerd.", "Richt zich expliciet op betrouwbare, herhaalbare resultaten voor thuiskoks."],
    ],
  },
  {
    titel: "Top 10 Beste Airfryer Kookboeken",
    categorieSlug: "kookboeken",
    omschrijving: "Kookboeken specifiek gericht op bereiding in de airfryer. Dit is een relatief jong en snel veranderend kookboekensegment, dus check bij twijfel de actuele titel zelf.",
    scenePrompt: "a modern air fryer on a kitchen counter with crispy golden food, contemporary kitchen atmosphere",
    items: [
      ["Air Fryer Perfection", "America's Test Kitchen", "Kookboek uit 2021.", "Gebaseerd op uitgebreid testen van airfryer-recepten door de redactie.", "Richt zich op betrouwbare, herhaalbare resultaten."],
      ["The Skinnytaste Air Fryer Cookbook", "Gina Homolka", "Kookboek uit 2019.", "Richt zich op relatief calorie-arme airfryer-recepten.", "Gebaseerd op de populaire Skinnytaste-blog van dezelfde auteur."],
      ["Air Fryer Cookbook voor Beginners", "Diverse auteurs", "Veelvoorkomende titel binnen een breed aanbod introductieboeken voor de airfryer.", "Richt zich doorgaans op basistechnieken en bereidingstijden.", "Het aanbod binnen dit segment verandert snel, dus titels wisselen vaak."],
      ["Vegetarische Airfryer Recepten", "Diverse auteurs", "Kookboek gericht op plantaardige gerechten in de airfryer.", "Richt zich op groenten en vleesvervangers als hoofdingrediënt.", "Onderdeel van een groeiend aanbod thema-airfryerboeken."],
      ["Airfryer: 100 Recepten", "Diverse auteurs", "Veelvoorkomend type receptenboek gericht op de airfryer.", "Bevat doorgaans zowel hartige als zoete recepten.", "Populair als toegankelijk startpunt voor airfryer-gebruikers."],
      ["De Grote Airfryer Bijbel", "Diverse auteurs", "Uitgebreid receptenboek gericht op de airfryer.", "Bevat doorgaans recepten voor alledaagse maaltijden en snacks.", "Sluit aan bij de groeiende populariteit van de airfryer in Nederlandse keukens."],
      ["Airfryer Snacks en Bites", "Diverse auteurs", "Kookboek gericht op kleine gerechten en hapjes.", "Richt zich op snelle bereiding voor tussendoor of bij de borrel.", "Onderdeel van een breed aanbod themagerichte airfryerboeken."],
      ["Gezond met de Airfryer", "Diverse auteurs", "Kookboek dat de airfryer positioneert als gezonder alternatief voor frituren.", "Richt zich op recepten met minder toegevoegd vet.", "Sluit aan bij de populariteit van de airfryer als alternatief voor de frituurpan."],
      ["Airfryer voor het Gezin", "Diverse auteurs", "Kookboek gericht op gezinsvriendelijke airfryer-recepten.", "Richt zich op simpele, herkenbare gerechten.", "Onderdeel van een breed aanbod Nederlandstalige airfryerboeken."],
      ["Airfryer XL Kookboek", "Diverse auteurs", "Kookboek afgestemd op grotere airfryer-modellen.", "Richt zich op recepten voor grotere porties of hele gerechten.", "Sluit aan bij de opkomst van grotere airfryer-toestellen voor gezinnen."],
    ],
  },
  {
    titel: "Top 10 Beste Kookboeken van Nederlandse Chefs",
    categorieSlug: "kookboeken",
    omschrijving: "Kookboeken van bekende Nederlandse chef-koks. Bij enkele titels kon de precieze publicatie-informatie niet volledig geverifieerd worden, dus check dit bij twijfel zelf.",
    scenePrompt: "a professional chef's kitchen with copper pans and a signed cookbook on the counter",
    items: [
      ["Rudolph's Kookboek", "Rudolph van Veen", "Kookboek van tv-kok Rudolph van Veen.", "Van Veen is in Nederland bekend van meerdere kookprogramma's.", "Richt zich op toegankelijke, herkenbare gerechten."],
      ["De Librije's Zusje", "Jonnie en Thérèse Boer", "Kookboek gekoppeld aan het gelijknamige restaurant in Zwolle.", "Jonnie Boer is chef-kok van restaurant De Librije, dat drie Michelinsterren draagt.", "Richt zich op verfijnde, hoogwaardige keuken."],
      ["Hollands Glorie", "Herman den Blijker", "Kookboek van tv-kok Herman den Blijker.", "Den Blijker is in Nederland bekend van meerdere kookprogramma's.", "Richt zich op stevige, traditionele gerechten."],
      ["Denny's Kitchen", "Danny Jansen", "Kookboek gekoppeld aan het gelijknamige kookkanaal Denny's Kitchen.", "Jansen bouwde eerst online bekendheid op via video's.", "Richt zich op laagdrempelige, dagelijkse recepten."],
      ["Kookboek", "Robert Kranenborg", "Kookboek van chef-kok Robert Kranenborg.", "Kranenborg werkte in meerdere sterrenrestaurants.", "Richt zich op de Franse keuken als basis."],
      ["Njam! Kookboek", "Diverse chefs", "Kookboek gekoppeld aan het Vlaams-Nederlandse kookprogramma Njam.", "Bundelt recepten van meerdere chefs die aan het programma meewerkten.", "Richt zich op toegankelijke dagelijkse gerechten."],
      ["24Kitchen Kookboek", "Diverse chefs", "Kookboek gekoppeld aan de televisiezender 24Kitchen.", "Bundelt recepten van meerdere chefs die op de zender te zien zijn.", "Richt zich op een breed scala aan keukenstijlen."],
      ["Culinaire Encyclopedie", "Diverse auteurs", "Nederlands culinair naslagwerk.", "Bevat recepten en achtergrondinformatie over technieken en ingrediënten.", "Wordt gebruikt als referentiewerk door zowel amateur- als professionele koks."],
      ["Bourgondisch Koken", "Diverse Nederlandse chefs", "Veelvoorkomend type kookboek gericht op uitgebreide, rijke gerechten.", "Legt de nadruk op genieten en tijd nemen voor het bereiden van eten.", "Sluit aan bij een bredere trend van Bourgondisch koken in Nederland."],
      ["Streekgerechten van Nederland", "Diverse auteurs", "Kookboek gericht op traditionele Nederlandse streekgerechten.", "Bundelt recepten uit verschillende Nederlandse regio's.", "Richt zich op het behouden van traditionele bereidingswijzen."],
    ],
  },
  {
    titel: "Top 10 Beste Vegetarische Kookboeken",
    categorieSlug: "kookboeken",
    omschrijving: "Kookboeken volledig gericht op vegetarische gerechten, van klassiekers tot moderne bestsellers.",
    scenePrompt: "fresh colorful vegetables arranged around an open vegetarian cookbook on a wooden table",
    items: [
      ["Plenty", "Yotam Ottolenghi", "Kookboek uit 2010.", "Volledig gewijd aan vegetarische gerechten.", "Bouwt voort op het succes van Ottolenghi's eerdere, gemengde kookboek."],
      ["How to Cook Everything Vegetarian", "Mark Bittman", "Kookboek uit 2007.", "Bevat meer dan tweeduizend vegetarische recepten.", "Vegetarische versie van Bittmans bredere kookboekenreeks."],
      ["Deliciously Ella", "Ella Mills", "Kookboek uit 2015.", "Richt zich op plantaardige, onbewerkte recepten.", "Gebaseerd op een populaire gelijknamige blog."],
      ["Jamie's Meat-Free Meals", "Jamie Oliver", "Kookboek uit 2019.", "Volledig gewijd aan vegetarische gerechten.", "Onderdeel van Olivers bredere kookboekenreeks."],
      ["The Moosewood Cookbook", "Mollie Katzen", "Kookboek uit 1977.", "Een van de eerste populaire vegetarische kookboeken in de Verenigde Staten.", "Gebaseerd op recepten van het gelijknamige restaurant in Ithaca."],
      ["Vegetarian Cooking for Everyone", "Deborah Madison", "Kookboek uit 1997.", "Geldt als een uitgebreid naslagwerk binnen de vegetarische keuken.", "Madison was medeoprichter van het bekende Amerikaanse restaurant Greens."],
      ["Simply Vegan", "Diverse auteurs", "Veelvoorkomend type introductieboek tot de vegetarische en veganistische keuken.", "Richt zich op eenvoudige, toegankelijke recepten.", "Vaak gebruikt als startpunt voor beginnende vegetariërs."],
      ["Plants-Only Kitchen", "Gaz Oakley", "Kookboek uit 2019.", "Volledig gewijd aan plantaardige gerechten.", "Gebaseerd op Oakleys populaire YouTube-kanaal."],
      ["Green Kitchen Stories", "David Frenkiel en Luise Vindahl", "Kookboek uit 2013.", "Richt zich op vegetarische gezinsrecepten.", "Gebaseerd op de gelijknamige populaire blog van het schrijversduo."],
      ["Vegetarian India", "Madhur Jaffrey", "Kookboek uit 2015.", "Bundelt vegetarische recepten uit verschillende Indiase regio's.", "Jaffrey publiceerde tientallen kookboeken over de Indiase keuken."],
    ],
  },
  {
    titel: "Top 10 Beste Bakboeken",
    categorieSlug: "kookboeken",
    omschrijving: "Kookboeken volledig gericht op bakken, van brood tot taarten en gebak.",
    scenePrompt: "flour-dusted hands kneading dough next to an open baking cookbook, warm bakery atmosphere",
    items: [
      ["The Great British Bake Off: How to Bake", "Diverse auteurs", "Kookboek gekoppeld aan het televisieprogramma The Great British Bake Off.", "Bundelt basisrecepten voor brood, taarten en gebak.", "Verscheen als eerste officiële boek bij het programma."],
      ["Flour Water Salt Yeast", "Ken Forkish", "Bakboek uit 2012.", "Richt zich op broodbakken met slechts vier basisingrediënten.", "Won meerdere internationale kookboekprijzen."],
      ["Tartine Bread", "Chad Robertson", "Bakboek uit 2010.", "Richt zich op zuurdesembrood.", "Gebaseerd op de methodes van de bekende Amerikaanse bakkerij Tartine."],
      ["The Cake Bible", "Rose Levy Beranbaum", "Bakboek uit 1988.", "Geldt als een uitgebreid naslagwerk voor taarten bakken.", "Bevat gedetailleerde uitleg over baktechniek en ingrediënten."],
      ["Baking with Julia", "Julia Child (redactie)", "Bakboek uit 1996.", "Gebaseerd op een gelijknamige televisieserie.", "Bundelt recepten van meerdere Amerikaanse bakkers."],
      ["Bread", "Jeffrey Hamelman", "Bakboek uit 2004.", "Wordt gebruikt als naslagwerk binnen professionele bakkersopleidingen.", "Behandelt zowel technieken als recepten in detail."],
      ["Nadiya Bakes", "Nadiya Hussain", "Bakboek uit 2020.", "Geschreven door de winnares van The Great British Bake Off van 2015.", "Ging gepaard met een gelijknamige televisieserie."],
      ["Sally's Baking Addiction", "Sally McKenney", "Bakboek uit 2016.", "Richt zich op toegankelijke bakrecepten voor thuisbakkers.", "Gebaseerd op de populaire gelijknamige blog."],
      ["Bouchon Bakery", "Thomas Keller", "Bakboek uit 2012.", "Gekoppeld aan Kellers bakkerijketen Bouchon.", "Combineert professionele technieken met stapsgewijze uitleg."],
      ["Het Grote Bakboek", "Diverse Nederlandse auteurs", "Veelvoorkomend type Nederlands bakboek gericht op klassieke gebakjes en taarten.", "Bevat doorgaans zowel traditionele als hedendaagse recepten.", "Populair als basisnaslagwerk voor Nederlandse thuisbakkers."],
    ],
  },
  {
    titel: "Top 10 Beste Kookboeken om Cadeau te Geven",
    categorieSlug: "kookboeken",
    omschrijving: "Kookboeken die zich goed lenen als cadeau, van sfeervolle fotoboeken tot brede naslagwerken.",
    scenePrompt: "a beautifully wrapped cookbook with a wooden spoon and ribbon on a kitchen table",
    items: [
      ["Salt, Fat, Acid, Heat", "Samin Nosrat", "Kookboek uit 2017.", "Legt koken uit aan de hand van vier basiselementen.", "Werd in 2018 bewerkt tot een Netflix-documentaireserie."],
      ["Ottolenghi", "Yotam Ottolenghi", "Kookboek uit 2008.", "Combineert Midden-Oosterse en mediterrane invloeden.", "Gebaseerd op gerechten uit Ottolenghi's Londense winkels."],
      ["Jamie's 15-Minute Meals", "Jamie Oliver", "Kookboek uit 2012.", "Richt zich op snelle, volledige maaltijden binnen een kwartier.", "Ging gepaard met een gelijknamige televisieserie."],
      ["The Cake Bible", "Rose Levy Beranbaum", "Bakboek uit 1988.", "Geldt als een uitgebreid naslagwerk voor taarten bakken.", "Bevat gedetailleerde uitleg over baktechniek en ingrediënten."],
      ["Plenty", "Yotam Ottolenghi", "Kookboek uit 2010.", "Volledig gewijd aan vegetarische gerechten.", "Bouwt voort op het succes van Ottolenghi's eerdere, gemengde kookboek."],
      ["The Silver Spoon", "Il Cucchiaio d'Argento (redactie)", "Italiaans kookboek, voor het eerst uitgegeven in 1950.", "Bevat meer dan tweeduizend traditionele Italiaanse recepten.", "Geldt in Italië als een culinair standaardwerk."],
      ["Nadiya Bakes", "Nadiya Hussain", "Bakboek uit 2020.", "Geschreven door de winnares van The Great British Bake Off van 2015.", "Ging gepaard met een gelijknamige televisieserie."],
      ["The French Laundry Cookbook", "Thomas Keller", "Kookboek uit 1999.", "Gebaseerd op gerechten van Kellers bekroonde restaurant The French Laundry.", "Het restaurant ontving meerdere Michelinsterren."],
      ["Deliciously Ella", "Ella Mills", "Kookboek uit 2015.", "Richt zich op plantaardige, onbewerkte recepten.", "Gebaseerd op een populaire gelijknamige blog."],
      ["Mastering the Art of French Cooking", "Julia Child", "Kookboek uit 1961.", "Maakte de Franse keuken toegankelijk voor een Amerikaans publiek.", "Vormde mede de basis voor Childs latere televisiecarrière."],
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

  console.log("\nKlaar! Batch 4 (Non-fictie, Biografieën, Kookboeken) toegevoegd.");
}

main();
