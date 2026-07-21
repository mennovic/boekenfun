// Auteurslijstjes: Nederlandse en Vlaamse schrijvers (20 lijstjes).
// Bij een aantal minder gedocumenteerde auteurs (Carry Slee, Toon Tellegen,
// Ronald Giphart, Özcan Akyol, Mano Bouzamour) is de feitelijke zekerheid
// lager en de lijst daarom bewust korter, in plaats van items te verzinnen.
// Run met: node scripts/seed-auteurs-nederlands.mjs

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

const AUTEUR = (naam) => `an artistic writer's desk with a typewriter and stacks of Dutch books, literary portrait atmosphere, tribute to ${naam}`;

const LIJSTJES = [
  {
    titel: "Top 10 Beste Boeken van Harry Mulisch",
    categorieSlug: "fictie",
    omschrijving: "Harry Mulisch geldt samen met Willem Frederik Hermans en Gerard Reve als een van de 'grote drie' van de naoorlogse Nederlandse literatuur.",
    scenePrompt: AUTEUR("Harry Mulisch"),
    items: [
      ["De Aanslag", "Harry Mulisch", "Roman uit 1982.", "Het verhaal draait om de gevolgen van een aanslag op een Duitse officier tijdens de Tweede Wereldoorlog.", "De verfilming uit 1986 won een Oscar voor beste niet-Engelstalige film."],
      ["De Ontdekking van de Hemel", "Harry Mulisch", "Roman van Harry Mulisch, verschenen in 1992.", "Het boek combineert filosofische en religieuze thema's met een verhaal over vriendschap.", "Werd in 2001 verfilmd onder dezelfde titel."],
      ["Het Stenen Bruidsbed", "Harry Mulisch", "Roman uit 1959.", "Speelt zich af rond het gebombardeerde Dresden.", "Geldt als een van Mulisch' vroege belangrijke werken."],
      ["De Procedure", "Harry Mulisch", "Roman uit 1998.", "Combineert een hedendaags verhaal met de legende van de Golem.", "Verkent thema's rond het scheppen van leven."],
      ["Siegfried", "Harry Mulisch", "Roman uit 2001.", "Verbeeldt een fictieve ontmoeting met Adolf Hitler.", "Verscheen kort na De Ontdekking van de Hemel."],
      ["Twee Vrouwen", "Harry Mulisch", "Roman uit 1975.", "Behandelt een liefdesrelatie tussen twee vrouwen.", "In 1979 verfilmd door George Sluizer."],
      ["De Elementen", "Harry Mulisch", "Novelle uit 1988.", "Bouwt op rond de vier klassieke elementen.", "Een van Mulisch' kortere, filosofischer werken."],
      ["Hoogste Tijd", "Harry Mulisch", "Roman uit 1985.", "Draait om een oudere acteur die zijn levenswerk herbeleeft.", "Combineert theater als thema met Mulisch' kenmerkende filosofische inslag."],
      ["Archibald Strohalm", "Harry Mulisch", "Debuutroman van Harry Mulisch uit 1952.", "Geschreven toen Mulisch nog geen twintig jaar oud was.", "Markeert het begin van een van de langste literaire carrières van Nederland."],
      ["Onze Vader", "Harry Mulisch", "Roman uit 2004.", "Een van Mulisch' latere romans.", "Verscheen ruim vijftig jaar na zijn debuut."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Willem Frederik Hermans",
    categorieSlug: "fictie",
    omschrijving: "Willem Frederik Hermans staat bekend om zijn pessimistische wereldbeeld en precieze, koele schrijfstijl.",
    scenePrompt: AUTEUR("Willem Frederik Hermans"),
    items: [
      ["De Donkere Kamer van Damokles", "Willem Frederik Hermans", "Roman uit 1958.", "Speelt zich af tijdens en na de Tweede Wereldoorlog.", "Geldt als een van de belangrijkste Nederlandse romans over verzet en identiteit."],
      ["Nooit Meer Slapen", "Willem Frederik Hermans", "Roman uit 1966.", "Volgt een geoloog tijdens een expeditie in Noorwegen.", "Wordt vaak gezien als Hermans' beste roman."],
      ["De Tranen der Acacia's", "Willem Frederik Hermans", "Debuutroman van Willem Frederik Hermans uit 1949.", "Speelt zich af tegen de achtergrond van de Tweede Wereldoorlog.", "Zorgde bij verschijning voor literaire controverse."],
      ["Ik Heb Altijd Gelijk", "Willem Frederik Hermans", "Roman uit 1951.", "Zorgde destijds voor een rechtszaak wegens vermeende godslastering.", "Draait om een cynische ex-KNIL-militair."],
      ["Herinneringen van een Engelbewaarder", "Willem Frederik Hermans", "Roman uit 1971.", "Verteld vanuit een ongebruikelijk perspectief.", "Een van Hermans' langere romans."],
      ["Een Heilige van de Horlogerie", "Willem Frederik Hermans", "Roman uit 1987.", "Een van Hermans' latere werken.", "Speelt zich deels af in Frankrijk, waar Hermans zelf woonde."],
      ["Au Pair", "Willem Frederik Hermans", "Roman uit 1989.", "Een van Hermans' laatste romans.", "Verscheen kort voor zijn dood in 1995."],
      ["Onder Professoren", "Willem Frederik Hermans", "Roman uit 1975.", "Satire op het universitaire leven.", "Deels geïnspireerd op Hermans' eigen ervaring als hoogleraar."],
      ["Mandarijnen op Zwavelzuur", "Willem Frederik Hermans", "Essaybundel uit 1963.", "Bevat scherpe literaire kritieken op tijdgenoten.", "Bekend om Hermans' polemische toon."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Cees Nooteboom",
    categorieSlug: "fictie",
    omschrijving: "Cees Nooteboom combineert romans met veelgeprezen reisverhalen en essays.",
    scenePrompt: AUTEUR("Cees Nooteboom"),
    items: [
      ["Rituelen", "Cees Nooteboom", "Roman uit 1980.", "Won de eerste editie van de AKO Literatuurprijs.", "Wordt internationaal gezien als een van Nooteboom's belangrijkste romans."],
      ["Het Volgende Verhaal", "Cees Nooteboom", "Roman uit 1991.", "Speelt zich af rond een leraar die op mysterieuze wijze in Lissabon ontwaakt.", "Een van Nooteboom's meest vertaalde werken."],
      ["Allerzielen", "Cees Nooteboom", "Roman uit 1998.", "Speelt zich af in het naoorlogse Berlijn.", "Behandelt thema's rond verlies en herinnering."],
      ["Philip en de Anderen", "Cees Nooteboom", "Debuutroman van Cees Nooteboom uit 1955.", "Geschreven toen Nooteboom begin twintig was.", "Markeerde het begin van een van de langste Nederlandse schrijverscarrières."],
      ["In Nederland", "Cees Nooteboom", "Roman uit 1984.", "Combineert Nederlandse landschappen met magisch-realistische elementen.", "Wijkt qua toon af van Nooteboom's meer realistische werk."],
      ["Paradijs Verloren", "Cees Nooteboom", "Roman uit 2004.", "Verwijst in de titel naar Miltons Paradise Lost.", "Speelt zich deels af in Australië en Europa."],
      ["De Omweg naar Santiago", "Cees Nooteboom", "Reisverhalen uit 1992.", "Beschrijft Nooteboom's reizen door Spanje.", "Geldt als een van de belangrijkste Nederlandstalige reisboeken."],
      ["Mokusei!", "Cees Nooteboom", "Novelle uit 1982.", "Speelt zich af in Japan.", "Combineert een liefdesverhaal met Nooteboom's fascinatie voor Japanse cultuur."],
      ["Brieven aan Poseidon", "Cees Nooteboom", "Essaybundel uit 2012.", "Bundelt beschouwende brieven gericht aan de Griekse zeegod.", "Een van Nooteboom's latere, meer essayistische werken."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Gerard Reve",
    categorieSlug: "fictie",
    omschrijving: "Gerard Reve wordt samen met Harry Mulisch en Willem Frederik Hermans gerekend tot de 'grote drie' van de Nederlandse naoorlogse literatuur.",
    scenePrompt: AUTEUR("Gerard Reve"),
    items: [
      ["De Avonden", "Gerard Reve", "Debuutroman van Gerard Reve, gepubliceerd in 1947.", "Beschrijft tien avonden uit het leven van de jonge kantoorbediende Frits van Egters.", "Geldt als een van de belangrijkste naoorlogse Nederlandse romans."],
      ["Op Weg naar het Einde", "Gerard Reve", "Briefroman/essaybundel uit 1963.", "Bevat de beroemde 'ezelsbrief', destijds aanleiding voor een rechtszaak wegens godslastering.", "Markeerde een keerpunt in Reves openlijke, religieus getinte schrijfstijl."],
      ["Nader tot U", "Gerard Reve", "Boek uit 1966, vervolg op Op Weg naar het Einde.", "Zet de kenmerkende brievenstijl van het eerdere boek voort.", "Reve werd voor delen hieruit vervolgd wegens smalende godslastering, maar vrijgesproken."],
      ["De Taal der Liefde", "Gerard Reve", "Roman uit 1972.", "Combineert religieuze en erotische thema's, kenmerkend voor Reves latere werk.", "Een van de bekendere titels uit zijn zogeheten Revisme-periode."],
      ["Een Circusjongen", "Gerard Reve", "Roman uit 1975.", "Speelt zich af rond een reis naar Spanje.", "Combineert autobiografische elementen met fictie."],
      ["Lieve Jongens", "Gerard Reve", "Roman uit 1973.", "Zorgde bij verschijning voor maatschappelijke discussie.", "Een van Reves meer controversiële werken."],
      ["Werther Nieland", "Gerard Reve", "Novelle uit 1949.", "Een van Reves vroegere, kortere werken.", "Verscheen kort na zijn debuutroman De Avonden."],
      ["Bezorgde Ouders", "Gerard Reve", "Roman uit 1988.", "Een van Reves latere romans.", "Combineert humor met religieuze thematiek."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Connie Palmen",
    categorieSlug: "fictie",
    omschrijving: "Connie Palmen combineert in haar romans filosofische reflectie met persoonlijke en biografische thema's.",
    scenePrompt: AUTEUR("Connie Palmen"),
    items: [
      ["De Wetten", "Connie Palmen", "Debuutroman van Connie Palmen uit 1991.", "Opgebouwd rond ontmoetingen met acht verschillende mannen.", "Won meerdere Nederlandse literaire prijzen."],
      ["Een Vrouw Alleen", "Connie Palmen", "Roman uit 1993.", "Losjes geïnspireerd op het leven van dichteres Sylvia Plath.", "Zorgde destijds voor discussie vanwege de herkenbare biografische verwijzingen."],
      ["I.M.", "Connie Palmen", "Boek uit 1998.", "Geschreven na de dood van Palmens partner, schrijver Ischa Meijer.", "Combineert persoonlijke rouw met literaire reflectie."],
      ["De Vriendschap", "Connie Palmen", "Roman uit 1995.", "Won de AKO Literatuurprijs.", "Behandelt een hechte vriendschap tussen twee vrouwen."],
      ["Lucifer", "Connie Palmen", "Roman uit 2007.", "Combineert een moordmysterie met filosofische reflectie.", "Een van Palmens latere romans."],
      ["Jij Zegt Het", "Connie Palmen", "Roman uit 2015.", "Verteld vanuit het perspectief van Ted Hughes, de echtgenoot van Sylvia Plath.", "Keert terug naar het onderwerp van Palmens eerdere roman Een Vrouw Alleen."],
      ["Logboek van een Onbarmhartig Jaar", "Connie Palmen", "Boek uit 2011.", "Geschreven na de dood van Palmens tweede partner.", "Combineert opnieuw persoonlijke rouw met literaire vorm."],
      ["Geheel de Uwe", "Connie Palmen", "Roman uit 2021.", "Een van Palmens meer recente romans.", "Zet haar kenmerkende combinatie van fictie en biografische elementen voort."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Renate Dorrestein",
    categorieSlug: "fictie",
    omschrijving: "Renate Dorrestein schreef romans die vaak draaien om disfunctionele gezinnen en de gevolgen van geweld.",
    scenePrompt: AUTEUR("Renate Dorrestein"),
    items: [
      ["Een Hart van Steen", "Renate Dorrestein", "Roman uit 1998.", "Behandelt de nasleep van een familietragedie.", "Geldt als een van Dorresteins bekendste romans."],
      ["Verborgen Gebreken", "Renate Dorrestein", "Roman uit 1996.", "Draait om verborgen familiegeheimen.", "Een van Dorresteins veelgelezen romans uit de jaren negentig."],
      ["Ontaarde Moeders", "Renate Dorrestein", "Roman uit 1992.", "Behandelt moederschap op een kritische, ongemakkelijke manier.", "Een van Dorresteins vroegere, spraakmakende romans."],
      ["Het Geheim van de Schrijver", "Renate Dorrestein", "Roman uit 2004.", "Combineert een familiegeheim met reflectie op het schrijverschap zelf.", "Een van Dorresteins latere romans."],
      ["Zolang er Leven is", "Renate Dorrestein", "Roman uit 2016.", "Een van Dorresteins meer recente romans.", "Zet haar kenmerkende thematiek rond gezinnen en trauma voort."],
      ["Weerwater", "Renate Dorrestein", "Roman van Renate Dorrestein.", "Onderdeel van Dorresteins bredere oeuvre rond gezinsdrama's.", "Kenmerkt zich, zoals veel van haar werk, door een donkere ondertoon met humoristische elementen."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Adriaan van Dis",
    categorieSlug: "fictie",
    omschrijving: "Adriaan van Dis combineert romans met reisverhalen, vaak met zijn eigen Indische familiegeschiedenis als terugkerend thema.",
    scenePrompt: AUTEUR("Adriaan van Dis"),
    items: [
      ["Nathan Sid", "Adriaan van Dis", "Debuutroman van Adriaan van Dis uit 1983.", "Bevat sterk autobiografische elementen over zijn jeugd.", "Markeerde het begin van Van Dis' schrijverscarrière."],
      ["Indische Duinen", "Adriaan van Dis", "Roman uit 1994.", "Behandelt Van Dis' jeugd met een vader die als KNIL-militair in Nederlands-Indië diende.", "Een van Van Dis' bekendste en meest gelezen boeken."],
      ["Familieziek", "Adriaan van Dis", "Roman uit 2002.", "Vervolg op de familiegeschiedenis uit Indische Duinen.", "Zet de autobiografische lijn van Van Dis' werk voort."],
      ["Ik Kom Terug", "Adriaan van Dis", "Roman uit 2014.", "Draait om de zorg voor zijn hoogbejaarde moeder.", "Combineert persoonlijke ervaring met bredere reflectie op ouder worden."],
      ["Tikkop", "Adriaan van Dis", "Roman uit 1996.", "Speelt zich af in Zuid-Afrika.", "Combineert reiservaring met fictie."],
      ["In Afrika", "Adriaan van Dis", "Reisverhalen uit 1991.", "Beschrijft Van Dis' reizen door Afrika.", "Een van Van Dis' bekendere non-fictiewerken."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Ronald Giphart",
    categorieSlug: "fictie",
    omschrijving: "Ronald Giphart schrijft romans die vaak draaien om vriendschap, uitgaansleven en relaties van generatiegenoten.",
    scenePrompt: AUTEUR("Ronald Giphart"),
    items: [
      ["Ik Ook van Jou", "Ronald Giphart", "Debuutroman van Ronald Giphart uit 1992.", "Draait om vriendschap en het uitgaansleven van een groep twintigers.", "Maakte Giphart op jonge leeftijd bekend."],
      ["Phileine Zegt Sorry", "Ronald Giphart", "Roman uit 1996.", "Draait om een verwarde liefdesdriehoek.", "In 2003 verfilmd."],
      ["Bevriezen", "Ronald Giphart", "Roman uit 2000.", "Een van Gipharts romans over relaties tussen leeftijdgenoten.", "Zet de herkenbare, luchtige toon van zijn eerdere werk voort."],
      ["Bushman", "Ronald Giphart", "Roman uit 1997.", "Combineert Gipharts kenmerkende generatiethematiek met een reiselement.", "Een van Gipharts populairdere romans uit de jaren negentig."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Carry Slee",
    categorieSlug: "kinderboeken",
    omschrijving: "Carry Slee schrijft sinds de jaren negentig kinder- en jeugdboeken die vaak maatschappelijke thema's als pesten behandelen.",
    scenePrompt: AUTEUR("Carry Slee"),
    items: [
      ["Spijt!", "Carry Slee", "Jeugdroman uit 2003.", "Behandelt de gevolgen van pesten op school.", "In 2006 verfilmd."],
      ["Zwarte Zwanen", "Carry Slee", "Jeugdroman uit 2005.", "Behandelt groepsdruk en uitsluiting onder tieners.", "Een van Slees veelgelezen jeugdromans over schoolthematiek."],
      ["Timboektoe", "Carry Slee", "Jeugdroman, later bewerkt tot een gelijknamige televisieserie.", "Behandelt spanningen en vriendschappen op de middelbare school.", "Een van de titels die Slee's populariteit als jeugdauteur mede vestigden."],
      ["Vriendinnetje", "Carry Slee", "Jeugdroman van Carry Slee.", "Behandelt vriendschap en relaties onder tieners.", "Onderdeel van Slees bredere oeuvre gericht op jonge lezers."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Toon Tellegen",
    categorieSlug: "kinderboeken",
    omschrijving: "Toon Tellegen is naast schrijver ook (kinder)psychiater, en staat vooral bekend om zijn dierenverhalen.",
    scenePrompt: AUTEUR("Toon Tellegen"),
    items: [
      ["Bijna Iedereen Kon Omvallen", "Toon Tellegen", "Verhalenbundel uit 1999.", "Onderdeel van Tellegens bekende reeks dierenverhalen.", "Kenmerkt zich door een filosofische, poëtische toon."],
      ["Misschien Wisten Zij Alles", "Toon Tellegen", "Verhalenbundel van Toon Tellegen.", "Volgt personages als de mier en de eekhoorn, kenmerkend voor Tellegens dierenverhalen.", "Onderdeel van een langlopende reeks bundels met vergelijkbare personages."],
      ["Het Geluk van de Vis", "Toon Tellegen", "Gedichtenbundel van Toon Tellegen.", "Tellegen schrijft naast verhalen ook poëzie.", "Combineert eenvoud met filosofische diepgang, kenmerkend voor zijn werk."],
      ["Juffrouw Kachel", "Toon Tellegen", "Kinderboek van Toon Tellegen.", "Een van Tellegens werken voor jonge lezers.", "Sluit aan bij zijn kenmerkende, licht surrealistische verteltoon."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Louis Couperus",
    categorieSlug: "fictie",
    omschrijving: "Louis Couperus geldt als een van de belangrijkste Nederlandse schrijvers rond 1900, bekend om zijn stilistische verfijning.",
    scenePrompt: AUTEUR("Louis Couperus"),
    items: [
      ["Eline Vere", "Louis Couperus", "Debuutroman van Louis Couperus uit 1889.", "Speelt zich af in de Haagse hogere kringen.", "Geldt als een van de belangrijkste Nederlandse romans van de negentiende eeuw."],
      ["De Stille Kracht", "Louis Couperus", "Roman uit 1900.", "Speelt zich af in Nederlands-Indië.", "Behandelt de botsing tussen koloniale rationaliteit en Javaanse mystiek."],
      ["Van Oude Mensen, de Dingen die Voorbijgaan", "Louis Couperus", "Roman uit 1906.", "Volgt de gevolgen van een misdaad over meerdere generaties.", "Geldt als een van Couperus' meesterwerken."],
      ["Langs Lijnen van Geleidelijkheid", "Louis Couperus", "Roman uit 1900.", "Behandelt een problematisch huwelijk.", "Bekend om de titel, die in het Nederlands een gevleugelde uitdrukking werd."],
      ["Metamorfoze", "Louis Couperus", "Roman uit 1897.", "Weerspiegelt Couperus' eigen zoektocht als schrijver.", "Een van zijn meer autobiografisch getinte romans."],
      ["De Boeken der Kleine Zielen", "Louis Couperus", "Viertallige romancyclus, verschenen tussen 1901 en 1903.", "Volgt de Haagse familie Van Lowe over meerdere generaties.", "Een van Couperus' omvangrijkste werken."],
      ["Xerxes", "Louis Couperus", "Roman uit 1919.", "Gebaseerd op de Perzische koning Xerxes.", "Onderdeel van Couperus' latere fascinatie voor de klassieke oudheid."],
      ["Iskander", "Louis Couperus", "Roman uit 1920.", "Behandelt het leven van Alexander de Grote.", "Een van Couperus' laatste grote romans."],
      ["Noodlot", "Louis Couperus", "Roman uit 1890.", "Behandelt de invloed van het lot op menselijke keuzes.", "Een van Couperus' vroege, internationaal vertaalde romans."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Anna Enquist",
    categorieSlug: "fictie",
    omschrijving: "Anna Enquist is naast romanschrijver ook dichter en werkte lange tijd als psychoanalytica.",
    scenePrompt: AUTEUR("Anna Enquist"),
    items: [
      ["Het Meesterstuk", "Anna Enquist", "Debuutroman van Anna Enquist uit 1994.", "Speelt zich af rond een gerestaureerd muziekinstrument.", "Markeerde Enquists overstap van poëzie naar de roman."],
      ["Het Geheim", "Anna Enquist", "Roman uit 1997.", "Draait om een muzikale familie met een verborgen geheim.", "Bevestigde Enquists positie als romanschrijver na haar debuut."],
      ["Contrapunt", "Anna Enquist", "Roman uit 2008.", "Combineert muziek als thema met persoonlijk verlies.", "Muziek is een terugkerend motief in Enquists werk."],
      ["De Verdovers", "Anna Enquist", "Roman uit 2011.", "Speelt zich af rond de medische wereld.", "Bouwt voort op Enquists eigen achtergrond in de psychologie."],
      ["Kwaad Gerucht", "Anna Enquist", "Roman van Anna Enquist.", "Onderdeel van Enquists bredere romanoeuvre.", "Zet haar kenmerkende combinatie van muziek en persoonlijk drama voort."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Kader Abdolah",
    categorieSlug: "fictie",
    omschrijving: "Kader Abdolah vluchtte in 1988 vanuit Iran naar Nederland en schrijft sindsdien in het Nederlands, zijn aangeleerde taal.",
    scenePrompt: AUTEUR("Kader Abdolah"),
    items: [
      ["Spijkerschrift", "Kader Abdolah", "Roman uit 2000.", "Verweeft de Perzische geschiedenis met Abdolahs eigen vluchtverhaal.", "Een van Abdolahs bekendste romans."],
      ["Het Huis van de Moskee", "Kader Abdolah", "Roman uit 2005.", "Volgt een Iraanse familie tijdens de Islamitische Revolutie.", "Een van Abdolahs meest gelezen en vertaalde boeken."],
      ["De Koning", "Kader Abdolah", "Roman uit 2011.", "Behandelt de negentiende-eeuwse Perzische geschiedenis.", "Combineert historische fictie met Abdolahs kenmerkende vertelstijl."],
      ["De Reis van de Lege Flessen", "Kader Abdolah", "Debuutbundel van Kader Abdolah uit 1997.", "Bevat verhalen over vluchtelingenervaringen.", "Een van Abdolahs eerste in het Nederlands gepubliceerde werken."],
      ["De Boodschapper", "Kader Abdolah", "Boek uit 2008.", "Herschrijft het leven van de profeet Mohammed.", "Zorgde bij verschijning voor discussie."],
      ["Papegaai Vloog Over de IJssel", "Kader Abdolah", "Roman van Kader Abdolah.", "Combineert Abdolahs Iraanse achtergrond met zijn Nederlandse leefomgeving.", "Onderdeel van zijn bredere oeuvre rond migratie en identiteit."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Abdelkader Benali",
    categorieSlug: "fictie",
    omschrijving: "Abdelkader Benali debuteerde op jonge leeftijd en won voor zijn tweede roman de Libris Literatuur Prijs.",
    scenePrompt: AUTEUR("Abdelkader Benali"),
    items: [
      ["Bruiloft aan Zee", "Abdelkader Benali", "Debuutroman van Abdelkader Benali uit 1996.", "Speelt zich af rond een Marokkaanse bruiloft.", "Won de Geertjan Lubberhuizenprijs voor beste debuut."],
      ["De Langverwachte", "Abdelkader Benali", "Roman uit 2002.", "Behandelt de terugkeer van een zoon na de dood van zijn vader.", "Won de Libris Literatuur Prijs."],
      ["Marathonloper", "Abdelkader Benali", "Roman uit 2010.", "Combineert sport met familiegeschiedenis.", "Een van Benali's latere romans."],
      ["De Stem van Mijn Moeder", "Abdelkader Benali", "Roman van Abdelkader Benali.", "Behandelt de relatie tussen ouders en kinderen binnen een migrantengezin.", "Onderdeel van Benali's bredere oeuvre rond identiteit en herkomst."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Tessa de Loo",
    categorieSlug: "fictie",
    omschrijving: "Tessa de Loo werd internationaal vooral bekend met De Tweeling, een van de bestverkochte Nederlandse romans ooit.",
    scenePrompt: AUTEUR("Tessa de Loo"),
    items: [
      ["De Tweeling", "Tessa de Loo", "Roman uit 1993.", "Volgt twee als kind gescheiden tweelingzussen aan weerszijden van de Duitse grens.", "In 2002 verfilmd, een van de best bezochte Nederlandse films ooit."],
      ["Meander", "Tessa de Loo", "Debuutbundel van Tessa de Loo uit 1983.", "Markeerde het begin van De Loo's schrijverscarrière.", "Verscheen tien jaar voor haar grote doorbraak met De Tweeling."],
      ["Isabelle", "Tessa de Loo", "Roman van Tessa de Loo.", "Onderdeel van De Loo's romanoeuvre van vóór haar internationale doorbraak.", "Verscheen in de jaren tachtig."],
      ["De Held", "Tessa de Loo", "Roman van Tessa de Loo.", "Verscheen na het grote succes van De Tweeling.", "Zet De Loo's kenmerkende thematiek rond de Tweede Wereldoorlog en Europese geschiedenis voort."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Griet Op de Beeck",
    categorieSlug: "fictie",
    omschrijving: "Griet Op de Beeck is een Vlaamse auteur die sinds haar debuut in 2013 uitgroeide tot een van de best verkochte Nederlandstalige schrijvers.",
    scenePrompt: AUTEUR("Griet Op de Beeck"),
    items: [
      ["Vele Hemels Boven de Zevende", "Griet Op de Beeck", "Debuutroman van Griet Op de Beeck uit 2013.", "Behandelt een disfunctioneel gezin vanuit het perspectief van een jonge verteller.", "Werd direct een bestseller in Vlaanderen en Nederland."],
      ["Kom Hier Dat Ik U Kus", "Griet Op de Beeck", "Roman uit 2014.", "Behandelt de gevolgen van een moeilijke jeugd op volwassen relaties.", "Bevestigde Op de Beecks positie als bestsellerauteur."],
      ["Gij Nu", "Griet Op de Beeck", "Roman uit 2016.", "Zet de herkenbare, directe stijl van haar eerdere romans voort.", "Behandelt opnieuw complexe familierelaties."],
      ["Het Beste Wat We Hebben", "Griet Op de Beeck", "Roman uit 2019.", "Een van Op de Beecks latere romans.", "Bouwt voort op haar kenmerkende thematiek rond gezinnen en kwetsbaarheid."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Dimitri Verhulst",
    categorieSlug: "fictie",
    omschrijving: "Dimitri Verhulst is een Vlaamse auteur die met De Helaasheid der Dingen internationaal doorbrak.",
    scenePrompt: AUTEUR("Dimitri Verhulst"),
    items: [
      ["De Helaasheid der Dingen", "Dimitri Verhulst", "Roman uit 2006.", "Gebaseerd op Verhulsts eigen jeugd in een drankzuchtig gezin.", "In 2009 verfilmd, een van de best bekeken Vlaamse films van dat jaar."],
      ["Problemski Hotel", "Dimitri Verhulst", "Roman uit 2003.", "Speelt zich af in een Belgisch asielcentrum.", "Verhulsts tweede roman, geschreven op basis van eigen ervaring als vrijwilliger."],
      ["De Laatkomer", "Dimitri Verhulst", "Roman uit 2013.", "Volgt een man die veinst dementerend te zijn.", "Won de Libris Literatuur Prijs."],
      ["Godverdomse Dagen op een Godverdomse Bol", "Dimitri Verhulst", "Roman uit 2008.", "Herschrijft de geschiedenis van de mensheid op satirische wijze.", "Bekend om de kenmerkende, felle titel."],
      ["Bloedboek", "Dimitri Verhulst", "Roman van Dimitri Verhulst.", "Onderdeel van Verhulsts bredere, vaak autobiografisch getinte oeuvre.", "Zet zijn kenmerkende combinatie van humor en somberheid voort."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Tom Lanoye",
    categorieSlug: "fictie",
    omschrijving: "Tom Lanoye is een Vlaamse auteur die zowel romans als toneelteksten schrijft.",
    scenePrompt: AUTEUR("Tom Lanoye"),
    items: [
      ["Sprakeloos", "Tom Lanoye", "Roman uit 2009.", "Behandelt de laatste levensjaren van Lanoyes moeder na een beroerte.", "Won meerdere Nederlandse en Vlaamse literaire prijzen."],
      ["Het Derde Huwelijk", "Tom Lanoye", "Roman uit 2006.", "Behandelt een problematisch huwelijk vanuit een ongebruikelijk perspectief.", "Een van Lanoyes bekendere romans."],
      ["Kartonnen Dozen", "Tom Lanoye", "Roman uit 1991.", "Behandelt een jeugdliefde tussen twee jongens.", "Een van Lanoyes vroegere, veelgelezen werken."],
      ["Zwarte Tranen", "Tom Lanoye", "Roman uit 1999.", "Speelt zich af in een Vlaamse stationsbuurt.", "Combineert Lanoyes kenmerkende barokke taalgebruik met een somber verhaal."],
      ["Gelukkige Slaven", "Tom Lanoye", "Roman van Tom Lanoye.", "Onderdeel van Lanoyes bredere romanoeuvre.", "Zet zijn kenmerkende, taalrijke stijl voort."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Özcan Akyol",
    categorieSlug: "fictie",
    omschrijving: "Özcan Akyol brak in 2012 door met zijn autobiografisch getinte debuutroman Eus.",
    scenePrompt: AUTEUR("Özcan Akyol"),
    items: [
      ["Eus", "Özcan Akyol", "Debuutroman van Özcan Akyol uit 2012.", "Bevat sterk autobiografische elementen over Akyols jeugd in Deventer.", "Werd direct een bestseller en vestigde Akyols naam als schrijver."],
      ["Mijn Klote Ouders", "Özcan Akyol", "Roman van Özcan Akyol.", "Zet de autobiografisch getinte toon van zijn debuut voort.", "Onderdeel van Akyols bredere oeuvre rond opgroeien in Nederland."],
      ["Budapest", "Özcan Akyol", "Roman van Özcan Akyol.", "Een van Akyols romans na zijn doorbraak met Eus.", "Combineert herkenbare humor met een kritische blik op de samenleving."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Mano Bouzamour",
    categorieSlug: "fictie",
    omschrijving: "Mano Bouzamour debuteerde in 2013 met De Belofte van Pisa, een roman die direct veel aandacht kreeg.",
    scenePrompt: AUTEUR("Mano Bouzamour"),
    items: [
      ["De Belofte van Pisa", "Mano Bouzamour", "Debuutroman van Mano Bouzamour uit 2013.", "Behandelt het opgroeien in de Amsterdamse Pijp als kind van Marokkaanse ouders.", "Bouzamour was net twintig jaar oud toen het boek verscheen."],
      ["Samir", "Mano Bouzamour", "Roman van Mano Bouzamour.", "Zet de thematiek van zijn debuut rond identiteit en herkomst voort.", "Verscheen na het succes van De Belofte van Pisa."],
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

  console.log("\nKlaar! Nederlandse en Vlaamse auteurslijstjes toegevoegd.");
}

main();
