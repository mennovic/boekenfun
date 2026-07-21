// Batch 5: Zelfhulp & Psychologie, Poëzie, Strips & Graphic Novels, Studieboeken (22 lijstjes).
// Suske en Wiske-albumtitels zijn geverifieerd via websearch (75-jarig-jubileum-
// publieksverkiezing), niet uit het geheugen gegokt. Studieboeken/naslagwerken
// zijn bewust generiek gehouden waar specifieke edities niet te verifiëren waren.
// Run met: node scripts/seed-batch5.mjs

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
  // --- Zelfhulp & Psychologie ---
  {
    titel: "Top 10 Beste Zelfhulpboeken Aller Tijden",
    categorieSlug: "zelfhulp-psychologie",
    omschrijving: "Zelfhulpboeken die generaties lezers hebben beïnvloed, van klassiekers uit de jaren dertig tot recente bestsellers.",
    scenePrompt: "a single candle glowing beside an open self-help book on a nightstand, calm reflective atmosphere",
    items: [
      ["How to Win Friends and Influence People", "Dale Carnegie", "Zelfhulpboek uit 1936.", "Behandelt sociale vaardigheden en overtuigingskracht.", "Behoort tot de bestverkochte zelfhulpboeken aller tijden."],
      ["The 7 Habits of Highly Effective People", "Stephen Covey", "Zelfhulpboek uit 1989.", "Beschrijft zeven gewoontes voor persoonlijke en professionele effectiviteit.", "Verkocht wereldwijd meer dan veertig miljoen exemplaren."],
      ["Think and Grow Rich", "Napoleon Hill", "Zelfhulpboek uit 1937.", "Gebaseerd op interviews met succesvolle zakenlieden uit die tijd.", "Behoort tot de bestverkochte zelfhulpboeken over rijkdom."],
      ["Man's Search for Meaning", "Viktor Frankl", "Memoires uit 1946.", "Combineert Frankls ervaringen in concentratiekampen met zijn psychologische theorieën.", "Verkocht wereldwijd meer dan zestien miljoen exemplaren."],
      ["Atomic Habits", "James Clear", "Zelfhulpboek uit 2018.", "Beschrijft hoe kleine, herhaalde gewoontes tot grote verandering leiden.", "Verkocht wereldwijd meer dan twintig miljoen exemplaren."],
      ["The Power of Now", "Eckhart Tolle", "Zelfhulpboek uit 1997.", "Richt zich op het loslaten van gedachten over verleden en toekomst.", "Werd internationaal bekend nadat Oprah Winfrey het boek aanbeval."],
      ["You Are a Badass", "Jen Sincero", "Zelfhulpboek uit 2013.", "Combineert humor met praktische adviezen over zelfvertrouwen.", "Stond wekenlang op de bestsellerlijst van The New York Times."],
      ["The Subtle Art of Not Giving a F*ck", "Mark Manson", "Zelfhulpboek uit 2016.", "Pleit voor het bewust kiezen waar je energie in steekt.", "Stond meer dan twee jaar op de bestsellerlijst van The New York Times."],
      ["Feeling Good", "David Burns", "Zelfhulpboek uit 1980.", "Gebaseerd op cognitieve gedragstherapie tegen depressie.", "Wordt vaak aanbevolen door therapeuten als aanvullend leesmateriaal."],
      ["The Four Agreements", "Don Miguel Ruiz", "Zelfhulpboek uit 1997.", "Gebaseerd op Toltaakse wijsheid.", "Stond meer dan een decennium op de bestsellerlijst van The New York Times."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Mindfulness",
    categorieSlug: "zelfhulp-psychologie",
    omschrijving: "Boeken over mindfulness en meditatie, van boeddhistische bronnen tot seculiere wetenschappelijke toepassingen.",
    scenePrompt: "a stack of smooth stones next to an open book on a meditation cushion, calm zen atmosphere",
    items: [
      ["The Power of Now", "Eckhart Tolle", "Boek uit 1997.", "Richt zich op het loslaten van gedachten over verleden en toekomst.", "Werd internationaal bekend nadat Oprah Winfrey het boek aanbeval."],
      ["Wherever You Go, There You Are", "Jon Kabat-Zinn", "Boek uit 1994.", "Introduceert mindfulness op toegankelijke wijze voor een breed publiek.", "Kabat-Zinn ontwikkelde het bekende MBSR-programma tegen stress."],
      ["The Miracle of Mindfulness", "Thich Nhat Hanh", "Boek uit 1975.", "Legt mindfulness uit via alledaagse handelingen zoals afwassen.", "Geschreven als brief aan een collega binnen de Vietnamese vredesbeweging."],
      ["Peace Is Every Step", "Thich Nhat Hanh", "Boek uit 1991.", "Beschrijft mindfulness als praktijk voor het dagelijks leven.", "Thich Nhat Hanh was een boeddhistische monnik en vredesactivist."],
      ["10% Happier", "Dan Harris", "Boek uit 2014.", "Beschrijft hoe een sceptische journalist mediteren leerde na een paniekaanval op televisie.", "Harris werkte als nieuwsanker voor ABC News."],
      ["Full Catastrophe Living", "Jon Kabat-Zinn", "Boek uit 1990.", "Beschrijft het achtweekse MBSR-programma tegen stress en pijn.", "Wordt gebruikt in ziekenhuizen en klinieken wereldwijd."],
      ["Radical Acceptance", "Tara Brach", "Boek uit 2003.", "Combineert boeddhistische inzichten met westerse psychologie.", "Brach werkt zelf als psycholoog en meditatieleraar."],
      ["Mindfulness in Plain English", "Bhante Gunaratana", "Boek uit 1991.", "Legt vipassana-meditatie stap voor stap uit.", "Geschreven door een Sri Lankaanse boeddhistische monnik."],
      ["The Untethered Soul", "Michael Singer", "Boek uit 2007.", "Behandelt de relatie tussen bewustzijn en gedachten.", "Stond wekenlang op de bestsellerlijst van The New York Times."],
      ["Search Inside Yourself", "Chade-Meng Tan", "Boek uit 2012.", "Combineert mindfulness met inzichten uit de neurowetenschap.", "Gebaseerd op een trainingsprogramma dat Tan bij Google ontwikkelde."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Productiviteit",
    categorieSlug: "zelfhulp-psychologie",
    omschrijving: "Boeken over het effectiever indelen van tijd en aandacht, van klassieke systemen tot recent onderzoek.",
    scenePrompt: "a tidy desk with a checklist, timer and coffee cup, focused productivity atmosphere",
    items: [
      ["Atomic Habits", "James Clear", "Zelfhulpboek uit 2018.", "Beschrijft hoe kleine, herhaalde gewoontes tot grote verandering leiden.", "Verkocht wereldwijd meer dan twintig miljoen exemplaren."],
      ["Getting Things Done", "David Allen", "Boek uit 2001.", "Introduceert een systeem om taken en projecten te organiseren.", "De afkorting GTD verwijst inmiddels naar een bredere productiviteitsmethode."],
      ["Deep Work", "Cal Newport", "Boek uit 2016.", "Pleit voor langere periodes van geconcentreerd werken zonder afleiding.", "Newport is hoogleraar computerwetenschappen aan Georgetown University."],
      ["The 4-Hour Workweek", "Tim Ferriss", "Boek uit 2007.", "Pleit voor het automatiseren en uitbesteden van werk.", "Stond meer dan vier jaar op de bestsellerlijst van The New York Times."],
      ["Eat That Frog!", "Brian Tracy", "Boek uit 2001.", "Pleit voor het eerst aanpakken van de moeilijkste taak van de dag.", "De titel verwijst naar een uitspraak die vaak aan Mark Twain wordt toegeschreven."],
      ["The Power of Habit", "Charles Duhigg", "Boek uit 2012.", "Beschrijft hoe gewoontes in de hersenen worden gevormd en veranderd.", "Duhigg werkte als journalist voor The New York Times."],
      ["Essentialism", "Greg McKeown", "Boek uit 2014.", "Pleit voor het bewust kiezen van minder, maar belangrijkere taken.", "Stond wekenlang op de bestsellerlijst van The Wall Street Journal."],
      ["The One Thing", "Gary Keller", "Boek uit 2013.", "Pleit voor het focussen op één belangrijke taak tegelijk.", "Geschreven door de oprichter van vastgoedbedrijf Keller Williams."],
      ["Indistractable", "Nir Eyal", "Boek uit 2019.", "Behandelt hoe afleiding ontstaat en hoe die te beperken is.", "Eyal schreef eerder ook over hoe producten verslavend worden gemaakt."],
      ["Digital Minimalism", "Cal Newport", "Boek uit 2019.", "Pleit voor bewuster gebruik van technologie en sociale media.", "Bouwt voort op Newports eerdere boek Deep Work."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Zelfvertrouwen",
    categorieSlug: "zelfhulp-psychologie",
    omschrijving: "Boeken die zelfvertrouwen en zelfacceptatie als kernthema behandelen.",
    scenePrompt: "a person's silhouette standing tall against a bright sunrise, empowering confident atmosphere",
    items: [
      ["You Are a Badass", "Jen Sincero", "Zelfhulpboek uit 2013.", "Combineert humor met praktische adviezen over zelfvertrouwen.", "Stond wekenlang op de bestsellerlijst van The New York Times."],
      ["The Subtle Art of Not Giving a F*ck", "Mark Manson", "Zelfhulpboek uit 2016.", "Pleit voor het bewust kiezen waar je energie in steekt.", "Stond meer dan twee jaar op de bestsellerlijst van The New York Times."],
      ["Daring Greatly", "Brené Brown", "Boek uit 2012.", "Behandelt kwetsbaarheid als bron van moed in plaats van zwakte.", "Gebaseerd op Browns onderzoek naar schaamte en verbondenheid."],
      ["The Gifts of Imperfection", "Brené Brown", "Boek uit 2010.", "Pleit voor het loslaten van perfectionisme.", "Bevat tien richtlijnen voor wat Brown wholehearted living noemt."],
      ["Feel the Fear and Do It Anyway", "Susan Jeffers", "Boek uit 1987.", "Behandelt het omgaan met angst bij het nemen van beslissingen.", "Behoort tot de vroege klassiekers binnen het zelfhulpgenre."],
      ["Mindset", "Carol Dweck", "Boek uit 2006.", "Onderscheidt een vaste en een groeigerichte mindset.", "Dweck is hoogleraar psychologie aan Stanford University."],
      ["Self-Compassion", "Kristin Neff", "Boek uit 2011.", "Pleit voor mildheid naar jezelf in plaats van harde zelfkritiek.", "Neff was een van de eerste onderzoekers die zelfcompassie wetenschappelijk bestudeerde."],
      ["The Confidence Code", "Katty Kay en Claire Shipman", "Boek uit 2014.", "Onderzoekt de wetenschap achter zelfvertrouwen, met de nadruk op vrouwen.", "Geschreven door twee Amerikaanse tv-journalisten."],
      ["Big Magic", "Elizabeth Gilbert", "Boek uit 2015.", "Behandelt creativiteit en de angst om iets nieuws te proberen.", "Geschreven door de auteur van Eat, Pray, Love."],
      ["Girl, Wash Your Face", "Rachel Hollis", "Boek uit 2018.", "Combineert persoonlijke verhalen met praktische adviezen.", "Stond meer dan een jaar op de bestsellerlijst van The New York Times."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Stress en Burn-out",
    categorieSlug: "zelfhulp-psychologie",
    omschrijving: "Boeken over het herkennen en aanpakken van chronische stress en burn-out.",
    scenePrompt: "a person exhaling slowly with eyes closed in soft light, calm recovery atmosphere",
    items: [
      ["Burnout", "Emily en Amelia Nagoski", "Boek uit 2019.", "Behandelt hoe stress in het lichaam vastloopt zonder dat de oorzaak wordt opgelost.", "Geschreven door een tweeling, van wie een als seksuologe en de ander als muziekdocent werkt."],
      ["Why Zebras Don't Get Ulcers", "Robert Sapolsky", "Boek uit 1994.", "Legt uit hoe chronische stress het lichaam beïnvloedt.", "Sapolsky is hoogleraar neurowetenschappen aan Stanford University."],
      ["When the Body Says No", "Gabor Maté", "Boek uit 2003.", "Onderzoekt het verband tussen chronische stress en lichamelijke ziekte.", "Maté werkte jarenlang als huisarts in Canada."],
      ["The Relaxation Response", "Herbert Benson", "Boek uit 1975.", "Beschrijft een vroege wetenschappelijke onderbouwing van meditatie tegen stress.", "Benson was cardioloog aan Harvard Medical School."],
      ["Rest", "Alex Soojung-Kim Pang", "Boek uit 2016.", "Onderzoekt de rol van rust bij productiviteit en creativiteit.", "Bevat voorbeelden van historische figuren met strikte rustroutines."],
      ["The Upward Spiral", "Alex Korb", "Boek uit 2015.", "Legt de neurowetenschap achter depressie en stress uit.", "Korb is neurowetenschapper verbonden aan de UCLA."],
      ["Full Catastrophe Living", "Jon Kabat-Zinn", "Boek uit 1990.", "Beschrijft het achtweekse MBSR-programma tegen stress en pijn.", "Wordt gebruikt in ziekenhuizen en klinieken wereldwijd."],
      ["Boundaries", "Henry Cloud en John Townsend", "Boek uit 1992.", "Behandelt het stellen van grenzen als manier om overbelasting te voorkomen.", "Behoort tot de bestverkochte boeken binnen het christelijke zelfhulpgenre."],
      ["10% Happier", "Dan Harris", "Boek uit 2014.", "Beschrijft hoe een sceptische journalist mediteren leerde na een paniekaanval op televisie.", "Harris werkte als nieuwsanker voor ABC News."],
      ["Can't Even", "Anne Helen Petersen", "Boek uit 2020.", "Behandelt burn-out specifiek bij de millennialgeneratie.", "Gebaseerd op een eerder veelgelezen essay van dezelfde auteur."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Relaties",
    categorieSlug: "zelfhulp-psychologie",
    omschrijving: "Boeken over communicatie, hechting en intimiteit binnen romantische relaties.",
    scenePrompt: "two coffee cups facing each other on a small table by a window, warm relationship atmosphere",
    items: [
      ["The 5 Love Languages", "Gary Chapman", "Boek uit 1992.", "Onderscheidt vijf manieren waarop mensen liefde geven en ontvangen.", "Behoort tot de bestverkochte relatieboeken ooit."],
      ["Men Are from Mars, Women Are from Venus", "John Gray", "Boek uit 1992.", "Behandelt communicatieverschillen tussen partners aan de hand van een planeetmetafoor.", "Een van de bestverkochte non-fictieboeken van de jaren negentig."],
      ["Attached", "Amir Levine en Rachel Heller", "Boek uit 2010.", "Past hechtingstheorie toe op volwassen liefdesrelaties.", "Onderscheidt een veilige, angstige en vermijdende hechtingsstijl."],
      ["Nonviolent Communication", "Marshall Rosenberg", "Boek uit 1999.", "Beschrijft een communicatiemethode gericht op empathie in plaats van verwijt.", "Rosenberg ontwikkelde de methode oorspronkelijk voor conflictbemiddeling."],
      ["The Seven Principles for Making Marriage Work", "John Gottman", "Boek uit 1999.", "Gebaseerd op decennialang onderzoek naar wat huwelijken laat slagen of mislukken.", "Gottman kon met zijn onderzoeksmethode met hoge nauwkeurigheid scheidingen voorspellen."],
      ["Hold Me Tight", "Sue Johnson", "Boek uit 2008.", "Gebaseerd op emotionally focused therapy voor stellen.", "Johnson ontwikkelde deze therapievorm zelf."],
      ["Getting the Love You Want", "Harville Hendrix", "Boek uit 1988.", "Behandelt hoe jeugdervaringen latere partnerkeuzes beïnvloeden.", "Vormde de basis voor Imago Relationship Therapy."],
      ["Mating in Captivity", "Esther Perel", "Boek uit 2006.", "Onderzoekt de spanning tussen intimiteit en verlangen in langdurige relaties.", "Perel werkt als relatietherapeut in New York."],
      ["Come As You Are", "Emily Nagoski", "Boek uit 2015.", "Behandelt de wetenschap achter vrouwelijk verlangen.", "Nagoski promoveerde op onderzoek naar seksuele gezondheidseducatie."],
      ["Boundaries", "Henry Cloud en John Townsend", "Boek uit 1992.", "Behandelt het stellen van grenzen binnen relaties.", "Behoort tot de bestverkochte boeken binnen het christelijke zelfhulpgenre."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Opvoeden",
    categorieSlug: "zelfhulp-psychologie",
    omschrijving: "Boeken met praktische inzichten over het opvoeden van kinderen, van communicatietechnieken tot bredere opvoedfilosofieën.",
    scenePrompt: "a parent's and child's hands stacked together on a wooden table, warm nurturing atmosphere",
    items: [
      ["How to Talk So Kids Will Listen & Listen So Kids Will Talk", "Adele Faber en Elaine Mazlish", "Boek uit 1980.", "Geeft praktische communicatietechnieken voor ouders.", "Behoort tot de meest aanbevolen opvoedboeken sinds verschijning."],
      ["The Whole-Brain Child", "Daniel Siegel en Tina Payne Bryson", "Boek uit 2011.", "Legt uit hoe de hersenontwikkeling van kinderen hun gedrag beïnvloedt.", "Siegel is hoogleraar psychiatrie aan de UCLA."],
      ["No-Drama Discipline", "Daniel Siegel en Tina Payne Bryson", "Boek uit 2014.", "Bouwt voort op The Whole-Brain Child, gericht op disciplinering zonder escalatie.", "Combineert neurowetenschap met praktische opvoedtips."],
      ["Positive Discipline", "Jane Nelsen", "Boek uit 1981.", "Pleit voor opvoeden zonder straffen of belonen.", "Verscheen sindsdien in meerdere herziene edities."],
      ["The Danish Way of Parenting", "Jessica Joelle Alexander en Iben Sandahl", "Boek uit 2014.", "Beschrijft opvoedprincipes die samenhangen met het hoge geluksniveau in Denemarken.", "Geschreven door een Amerikaanse en een Deense auteur."],
      ["Bringing Up Bébé", "Pamela Druckerman", "Boek uit 2012.", "Vergelijkt Franse en Amerikaanse opvoedstijlen.", "Geschreven door een Amerikaanse journaliste die in Parijs woonde."],
      ["Free-Range Kids", "Lenore Skenazy", "Boek uit 2009.", "Pleit voor meer zelfstandigheid en minder overbescherming van kinderen.", "Skenazy kreeg landelijke aandacht na een artikel over haar negenjarige zoon die alleen met de metro reisde."],
      ["Battle Hymn of the Tiger Mother", "Amy Chua", "Memoires uit 2011.", "Beschrijft een strenge, prestatiegerichte opvoedstijl.", "Zorgde bij verschijning voor internationale discussie over opvoedstijlen."],
      ["Simplicity Parenting", "Kim John Payne", "Boek uit 2009.", "Pleit voor minder spullen en minder drukte in het leven van kinderen.", "Payne werkte jarenlang als leraar en gezinstherapeut."],
      ["Peaceful Parent, Happy Kids", "Laura Markham", "Boek uit 2012.", "Combineert gehechtheidsgerichte opvoeding met praktische adviezen.", "Markham promoveerde in klinische psychologie aan Columbia University."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Gewoontes Veranderen",
    categorieSlug: "zelfhulp-psychologie",
    omschrijving: "Boeken die uitleggen hoe gewoontes ontstaan en hoe ze bewust te veranderen zijn.",
    scenePrompt: "a calendar with checkmarks beside a cup of tea, habit-tracking morning routine atmosphere",
    items: [
      ["Atomic Habits", "James Clear", "Zelfhulpboek uit 2018.", "Beschrijft hoe kleine, herhaalde gewoontes tot grote verandering leiden.", "Verkocht wereldwijd meer dan twintig miljoen exemplaren."],
      ["The Power of Habit", "Charles Duhigg", "Boek uit 2012.", "Beschrijft hoe gewoontes in de hersenen worden gevormd en veranderd.", "Duhigg werkte als journalist voor The New York Times."],
      ["Tiny Habits", "BJ Fogg", "Boek uit 2019.", "Pleit voor het beginnen met extreem kleine gedragsveranderingen.", "Fogg leidt een gedragsonderzoekslab aan Stanford University."],
      ["Better Than Before", "Gretchen Rubin", "Boek uit 2015.", "Onderscheidt verschillende persoonlijkheidstypes in hoe mensen gewoontes vormen.", "Rubin schreef eerder ook het bekende boek The Happiness Project."],
      ["The 7 Habits of Highly Effective People", "Stephen Covey", "Zelfhulpboek uit 1989.", "Beschrijft zeven gewoontes voor persoonlijke en professionele effectiviteit.", "Verkocht wereldwijd meer dan veertig miljoen exemplaren."],
      ["Willpower", "Roy Baumeister en John Tierney", "Boek uit 2011.", "Behandelt wilskracht als een uitputbare hulpbron.", "Gebaseerd op Baumeisters psychologisch onderzoek naar zelfcontrole."],
      ["The Now Habit", "Neil Fiore", "Boek uit 1988.", "Richt zich specifiek op het overwinnen van uitstelgedrag.", "Combineert psychologische inzichten met praktische oefeningen."],
      ["Switch", "Chip Heath en Dan Heath", "Boek uit 2010.", "Gebruikt de metafoor van een ruiter en een olifant om verandering uit te leggen.", "Geschreven door twee broers die vaker samen boeken publiceerden."],
      ["Mini Habits", "Stephen Guise", "Boek uit 2013.", "Pleit voor belachelijk kleine doelen als startpunt voor verandering.", "Oorspronkelijk in eigen beheer uitgegeven."],
      ["Deep Work", "Cal Newport", "Boek uit 2016.", "Pleit voor langere periodes van geconcentreerd werken zonder afleiding.", "Newport is hoogleraar computerwetenschappen aan Georgetown University."],
    ],
  },
  // --- Poëzie ---
  {
    titel: "Top 10 Mooiste Gedichtenbundels",
    categorieSlug: "poezie",
    omschrijving: "Gedichtenbundels die generaties lezers hebben geraakt, van negentiende-eeuwse klassiekers tot moderne bestsellers.",
    scenePrompt: "an antique poetry book open on a windowsill with soft morning light, gentle poetic atmosphere",
    items: [
      ["Leaves of Grass", "Walt Whitman", "Gedichtenbundel, voor het eerst gepubliceerd in 1855.", "Whitman bleef de bundel zijn hele leven uitbreiden en herzien.", "Geldt als een van de invloedrijkste bundels uit de Amerikaanse poëzie."],
      ["Ariel", "Sylvia Plath", "Gedichtenbundel, postuum uitgegeven in 1965.", "Bevat gedichten geschreven in de laatste maanden van Plaths leven.", "Samengesteld en uitgegeven door haar toenmalige echtgenoot, dichter Ted Hughes."],
      ["Milk and Honey", "Rupi Kaur", "Gedichtenbundel uit 2014.", "Combineert korte gedichten met eenvoudige illustraties.", "Werd aanvankelijk in eigen beheer uitgegeven."],
      ["The Sun and Her Flowers", "Rupi Kaur", "Gedichtenbundel uit 2017, vervolg op Milk and Honey.", "Verdeeld in vijf thematische hoofdstukken.", "Stond bij verschijning direct bovenaan de bestsellerlijst van The New York Times."],
      ["Devotions", "Mary Oliver", "Verzamelbundel uit 2017.", "Bundelt gedichten uit vijf decennia van Olivers carrière.", "Oliver won eerder de Pulitzerprijs voor poëzie."],
      ["Four Quartets", "T.S. Eliot", "Gedichtenreeks, voltooid in 1943.", "Bestaat uit vier afzonderlijke, samenhangende gedichten.", "Eliot ontving in 1948 de Nobelprijs voor Literatuur."],
      ["Howl and Other Poems", "Allen Ginsberg", "Gedichtenbundel uit 1956.", "Zorgde bij verschijning voor een rechtszaak wegens obsceniteit.", "Geldt als een kernwerk van de Beat Generation."],
      ["The Waste Land", "T.S. Eliot", "Lang gedicht uit 1922.", "Geldt als een van de invloedrijkste gedichten van de twintigste eeuw.", "Bevat verwijzingen naar tientallen andere literaire en religieuze bronnen."],
      ["Verzamelde Gedichten", "Martinus Nijhoff", "Bundelt het dichtwerk van Martinus Nijhoff.", "Nijhoff geldt als een van de belangrijkste Nederlandse dichters van de twintigste eeuw.", "Zijn gedicht Awater behoort tot de bekendste Nederlandstalige gedichten."],
      ["Mei", "Herman Gorter", "Lang gedicht uit 1889.", "Geldt als een van de belangrijkste werken van de Nederlandse Tachtigers-beweging.", "Beschrijft de lente via het personage Mei."],
    ],
  },
  {
    titel: "Top 10 Beste Nederlandse Dichters",
    categorieSlug: "poezie",
    omschrijving: "Nederlandse dichters die met hun werk de Nederlandstalige poëzie hebben gevormd.",
    scenePrompt: "a vintage typewriter with a poem half-typed on paper, literary Dutch atmosphere",
    items: [
      ["Mei", "Herman Gorter", "Lang gedicht uit 1889.", "Geldt als een van de belangrijkste werken van de Nederlandse Tachtigers-beweging.", "Beschrijft de lente via het personage Mei."],
      ["Verzamelde Gedichten", "Martinus Nijhoff", "Bundelt het dichtwerk van Martinus Nijhoff.", "Nijhoff geldt als een van de belangrijkste Nederlandse dichters van de twintigste eeuw.", "Zijn gedicht Awater behoort tot de bekendste Nederlandstalige gedichten."],
      ["Cryptogamen", "Gerrit Achterberg", "Verzamelbundel van Gerrit Achterberg.", "Achterberg wordt gezien als een van de belangrijkste Nederlandse dichters van de twintigste eeuw.", "Zijn werk combineert persoonlijke thema's met een hermetische stijl."],
      ["Parken en Woestijnen", "M. Vasalis", "Debuutbundel van M. Vasalis uit 1940.", "Vasalis was naast dichter ook werkzaam als psychiater.", "Haar werk wordt gekenmerkt door heldere, toegankelijke taal."],
      ["Apocrief / De Analphabetische Naam", "Lucebert", "Gedichtenbundel uit 1952.", "Lucebert wordt gezien als de belangrijkste dichter van de Vijftigers-beweging.", "Combineerde poëzie met een carrière als schilder."],
      ["Dichtwerk", "Remco Campert", "Bundelt het dichtwerk van Remco Campert.", "Campert was, net als Lucebert, verbonden aan de Vijftigers-beweging.", "Ontving in 2001 de P.C. Hooft-prijs voor zijn hele oeuvre."],
      ["Dichtwerk", "Rutger Kopland", "Bundelt het dichtwerk van Rutger Kopland, pseudoniem van Rutger van den Hoofdakker.", "Kopland werkte naast zijn dichterschap als hoogleraar psychiatrie.", "Ontving in 1988 de P.C. Hooft-prijs."],
      ["Voor wie ik liefheb wil ik heten", "Neeltje Maria Min", "Debuutbundel uit 1978.", "Behoort tot de bestverkochte Nederlandse dichtbundels ooit.", "Werk kenmerkt zich door een directe, persoonlijke toon."],
      ["Het Innerlijk Behang", "Hans Lodeizen", "De enige tijdens zijn leven gepubliceerde bundel van Hans Lodeizen.", "Lodeizen overleed in 1950 op 26-jarige leeftijd.", "Wordt gezien als een belangrijke voorloper van de Vijftigers-beweging."],
      ["Dichtwerk", "Ida Gerhardt", "Bundelt het dichtwerk van Ida Gerhardt, actief vanaf de jaren dertig.", "Ontving in 1976 de P.C. Hooft-prijs voor haar hele oeuvre.", "Haar werk combineert klassieke vormen met religieuze thema's."],
    ],
  },
  {
    titel: "Top 10 Mooiste Gedichten over Liefde",
    categorieSlug: "poezie",
    omschrijving: "Gedichten waarin liefde het centrale thema vormt, van zestiende-eeuwse sonnetten tot twintigste-eeuws werk.",
    scenePrompt: "a handwritten love letter with a pressed rose beside an inkwell, romantic vintage atmosphere",
    items: [
      ["Sonnet 18 (Shall I Compare Thee to a Summer's Day?)", "William Shakespeare", "Sonnet, gepubliceerd in 1609.", "Onderdeel van een reeks van 154 sonnetten van Shakespeare.", "Een van de meest geciteerde liefdesgedichten in de Engelse taal."],
      ["How Do I Love Thee?", "Elizabeth Barrett Browning", "Sonnet uit de bundel Sonnets from the Portuguese, 1850.", "Geschreven voor haar echtgenoot, dichter Robert Browning.", "Behoort tot de bekendste liefdesgedichten uit de Victoriaanse tijd."],
      ["Annabel Lee", "Edgar Allan Poe", "Gedicht uit 1849.", "Poe's laatst voltooide gedicht, gepubliceerd na zijn dood.", "Vertelt over een jonge, verloren liefde."],
      ["She Walks in Beauty", "Lord Byron", "Gedicht uit 1814.", "Geschreven na een ontmoeting met een nicht van Byron op een feest.", "Bekend om de openingsregel over schoonheid vergeleken met de nacht."],
      ["When You Are Old", "W.B. Yeats", "Gedicht uit 1893.", "Geïnspireerd door Yeats' onbeantwoorde liefde voor Maud Gonne.", "Gebaseerd op een gedicht van de zestiende-eeuwse dichter Pierre de Ronsard."],
      ["i carry your heart with me", "E.E. Cummings", "Gedicht uit 1952.", "Bekend om het ontbreken van conventionele interpunctie en hoofdletters.", "Wordt vaak voorgelezen op bruiloften."],
      ["Wild Nights – Wild Nights!", "Emily Dickinson", "Gedicht, geschreven rond 1861, postuum gepubliceerd.", "Dickinson publiceerde tijdens haar leven slechts een handvol van haar bijna 1800 gedichten.", "Staat bekend om de intense, gepassioneerde toon."],
      ["The Sun Rising", "John Donne", "Gedicht, geschreven rond 1633, postuum gepubliceerd.", "Beschrijft de zon als indringer in een liefdesnacht.", "Donne wordt gezien als grondlegger van de metaphysical poets."],
      ["Bright Star", "John Keats", "Gedicht, geschreven rond 1819, postuum gepubliceerd.", "Zou geschreven zijn voor Keats' geliefde Fanny Brawne.", "Gaf later de titel aan een gelijknamige film uit 2009."],
      ["Love Sonnet XVII", "Pablo Neruda", "Gedicht uit de bundel 100 Love Sonnets, 1959.", "Bekend om de openingsregel over een roos van zout.", "Neruda ontving in 1971 de Nobelprijs voor Literatuur."],
    ],
  },
  {
    titel: "Top 10 Beste Poëziebundels voor Beginners",
    categorieSlug: "poezie",
    omschrijving: "Toegankelijke gedichtenbundels om kennis te maken met poëzie, zonder voorkennis nodig te hebben.",
    scenePrompt: "a cozy reading chair with a slim poetry book and warm blanket, inviting first-read atmosphere",
    items: [
      ["Milk and Honey", "Rupi Kaur", "Gedichtenbundel uit 2014.", "Combineert korte gedichten met eenvoudige illustraties.", "Werd aanvankelijk in eigen beheer uitgegeven."],
      ["The Sun and Her Flowers", "Rupi Kaur", "Gedichtenbundel uit 2017, vervolg op Milk and Honey.", "Verdeeld in vijf thematische hoofdstukken.", "Stond bij verschijning direct bovenaan de bestsellerlijst van The New York Times."],
      ["Devotions", "Mary Oliver", "Verzamelbundel uit 2017.", "Bundelt gedichten uit vijf decennia van Olivers carrière.", "Oliver won eerder de Pulitzerprijs voor poëzie."],
      ["Where the Sidewalk Ends", "Shel Silverstein", "Gedichtenbundel uit 1974.", "Combineert speelse gedichten met eigen illustraties.", "Populair bij zowel kinderen als volwassenen."],
      ["A Light in the Attic", "Shel Silverstein", "Gedichtenbundel uit 1981, vervolg op Where the Sidewalk Ends.", "Stond meer dan een jaar op de bestsellerlijst van The New York Times.", "Combineert speelse gedichten met eigen illustraties."],
      ["Ariel", "Sylvia Plath", "Gedichtenbundel, postuum uitgegeven in 1965.", "Bevat gedichten geschreven in de laatste maanden van Plaths leven.", "Samengesteld en uitgegeven door haar toenmalige echtgenoot, dichter Ted Hughes."],
      ["Leaves of Grass", "Walt Whitman", "Gedichtenbundel, voor het eerst gepubliceerd in 1855.", "Whitman bleef de bundel zijn hele leven uitbreiden en herzien.", "Geldt als een van de invloedrijkste bundels uit de Amerikaanse poëzie."],
      ["Home Body", "Rupi Kaur", "Gedichtenbundel uit 2020, derde bundel van Rupi Kaur.", "Richt zich op zelfacceptatie en innerlijke rust.", "Stond bij verschijning direct bovenaan internationale bestsellerlijsten."],
      ["The Poetry Pharmacy", "William Sieghart", "Bloemlezing uit 2017.", "Koppelt gedichten aan specifieke levensmomenten of emoties.", "Bedoeld als toegankelijke ingang tot poëzie voor nieuwe lezers."],
      ["Verzamelde Gedichten", "Martinus Nijhoff", "Bundelt het dichtwerk van Martinus Nijhoff.", "Nijhoff geldt als een van de belangrijkste Nederlandse dichters van de twintigste eeuw.", "Zijn gedicht Awater behoort tot de bekendste Nederlandstalige gedichten."],
    ],
  },
  // --- Strips & Graphic Novels ---
  {
    titel: "Top 10 Beste Nederlandstalige Stripboeken",
    categorieSlug: "strips-graphic-novels",
    omschrijving: "Bekende Nederlandstalige stripreeksen, uit zowel Nederland als België.",
    scenePrompt: "colorful comic book panels displayed on a shelf in a cozy comic shop, nostalgic atmosphere",
    items: [
      ["Suske en Wiske", "Willy Vandersteen", "Belgische stripreeks, gestart in 1945.", "Een van de populairste Nederlandstalige stripreeksen, ook in Nederland.", "Telt inmiddels meer dan driehonderd albums."],
      ["Agent 327", "Martin Lodewijk", "Nederlandse stripreeks, gestart in 1967.", "Volgt een Nederlandse geheim agent.", "Later voortgezet door tekenaar Peter de Wit."],
      ["Douwe Dabbert", "Piet Wijn en Thom Roep", "Nederlandse stripreeks, gestart in 1976.", "Volgt een reizende dwerg met een baard vol magische krachten.", "Werd gepubliceerd in het stripblad Eppo."],
      ["Storm", "Don Lawrence", "Sciencefictionstrip, gestart in 1978.", "Geproduceerd in opdracht van een Nederlandse uitgeverij.", "Getekend door de Britse illustrator Don Lawrence."],
      ["De Kiekeboes", "Merho", "Belgische stripreeks, gestart in 1977.", "Volgt de dagelijkse avonturen van een Vlaams gezin.", "Een van de langstlopende Vlaamse stripreeksen."],
      ["Sjors en Sjimmie", "Diverse auteurs", "Nederlandse stripreeks met een geschiedenis vanaf de jaren dertig.", "Oorspronkelijk gebaseerd op een Amerikaanse strip.", "Verscheen decennialang in het gelijknamige stripblad."],
      ["Fokke & Sukke", "John Reid, Jean-Marc van Tol en Bastiaan Geleijnse", "Nederlandse dagelijkse strip, gestart in 1998.", "Volgt twee absurdistische pinguïnachtige personages.", "Verschijnt dagelijks in de Volkskrant."],
      ["Tom Poes", "Marten Toonder", "Nederlandse stripreeks, gestart in 1941.", "Volgt kater Tom Poes en heer Bommel.", "Toonder introduceerde tientallen woorden die inmiddels in het Nederlands zijn opgenomen."],
      ["Willy en Wanda", "Piet Wijn", "Nederlandse stripreeks, gestart in 1974.", "Volgt een tovenaarsleerling en zijn vriendin.", "Getekend door dezelfde illustrator als Douwe Dabbert."],
      ["Eric de Noorman", "Hans G. Kresse", "Nederlandse stripreeks, gestart in 1946.", "Combineert avontuur met elementen uit de Noorse mythologie.", "Geldt als een van de klassiekers van de Nederlandse stripgeschiedenis."],
    ],
  },
  {
    titel: "Top 10 Beste Graphic Novels Aller Tijden",
    categorieSlug: "strips-graphic-novels",
    omschrijving: "Graphic novels die het medium als volwaardige literaire vorm op de kaart hebben gezet.",
    scenePrompt: "a dramatic ink-drawn comic panel spread across an open graphic novel, moody artistic atmosphere",
    items: [
      ["Watchmen", "Alan Moore en Dave Gibbons", "Graphic novel, verschenen tussen 1986 en 1987.", "Herziet het superheldengenre op realistische, complexe wijze.", "Stond in 2005 op de lijst van Time's honderd beste Engelstalige romans sinds 1923."],
      ["Maus", "Art Spiegelman", "Graphic novel, verschenen tussen 1980 en 1991.", "Vertelt het verhaal van Spiegelmans vader tijdens de Holocaust, met dieren als personages.", "Won in 1992 een speciale Pulitzerprijs."],
      ["Persepolis", "Marjane Satrapi", "Graphic novel uit 2000.", "Beschrijft Satrapi's jeugd tijdens de Iraanse Revolutie.", "In 2007 verfilmd als animatiefilm."],
      ["V for Vendetta", "Alan Moore en David Lloyd", "Graphic novel, verschenen tussen 1982 en 1989.", "Speelt zich af in een fictieve, totalitaire toekomst van Groot-Brittannië.", "In 2005 verfilmd."],
      ["The Sandman", "Neil Gaiman", "Stripreeks, gestart in 1989.", "Volgt Dream, een van de zeven Endless.", "Gaiman won voor de reeks als eerste striptekenaar een World Fantasy Award."],
      ["Batman: The Dark Knight Returns", "Frank Miller", "Graphic novel uit 1986.", "Beschrijft een oudere, teruggekeerde Batman.", "Beïnvloedde de latere, donkerdere toon van veel Batman-verhalen."],
      ["Fun Home", "Alison Bechdel", "Graphic novel uit 2006.", "Beschrijft Bechdels jeugd en de relatie met haar overleden vader.", "Later bewerkt tot een bekroonde musical."],
      ["Blankets", "Craig Thompson", "Graphic novel uit 2003.", "Autobiografisch werk over jeugd, geloof en een eerste liefde.", "Een van de dikste eendelige graphic novels ooit gepubliceerd."],
      ["Saga", "Brian K. Vaughan en Fiona Staples", "Stripreeks, gestart in 2012.", "Combineert sciencefiction en fantasy in een epische familiegeschiedenis.", "Won meerdere Eisner Awards, de belangrijkste stripprijs in de Verenigde Staten."],
      ["American Born Chinese", "Gene Luen Yang", "Graphic novel uit 2006.", "Combineert drie verhaallijnen rond Chinees-Amerikaanse identiteit.", "Eerste graphic novel die genomineerd werd voor de National Book Award."],
    ],
  },
  {
    titel: "Top 10 Beste Suske en Wiske-albums",
    categorieSlug: "strips-graphic-novels",
    omschrijving: "Albums uit de Suske en Wiske-reeks die bij een publieksverkiezing voor het 75-jarig jubileum van de reeks als favoriet naar voren kwamen.",
    scenePrompt: "a colorful vintage Belgian comic book cover style illustration with adventurous characters",
    items: [
      ["Het Eiland Amoras", "Willy Vandersteen", "Het allereerste Suske en Wiske-verhaal, verschenen als krantenstrip in 1945.", "Introduceerde de hoofdpersonages van de reeks.", "Eindigde als tweede plek in een publieksverkiezing naar het beste album, gehouden voor het 75-jarig jubileum in 2020."],
      ["De Schat van Beersel", "Willy Vandersteen", "Album uit de Suske en Wiske-reeks.", "Werd verkozen tot beste album ooit tijdens een publieksverkiezing voor het 75-jarig jubileum van de reeks in 2020.", "Versloeg daarbij nipt Het Eiland Amoras en De Kaartendans."],
      ["De Kaartendans", "Willy Vandersteen", "Album uit de Suske en Wiske-reeks, verschenen in 1962.", "Eindigde op de derde plek in de publieksverkiezing voor het 75-jarig jubileum in 2020.", "Behoort tot de meest geliefde albums onder vaste lezers."],
      ["De Sissende Sampan", "Willy Vandersteen", "Album uit de Suske en Wiske-reeks.", "Werd door lezers genoemd als een van de favoriete albums uit de reeks.", "Titel volgt het kenmerkende alliteratiepatroon van veel albumnamen in de reeks."],
      ["De Bokkerijders", "Willy Vandersteen", "Album uit de Suske en Wiske-reeks.", "Werd door lezers genoemd als een van de favoriete albums uit de reeks.", "Titel verwijst naar een bekende Limburgse legende over een roversbende."],
      ["De Dolle Musketiers", "Willy Vandersteen", "Album uit de Suske en Wiske-reeks.", "Werd door lezers genoemd als een van de favoriete albums uit de reeks.", "Titel verwijst naar het klassieke verhaal van de Drie Musketiers."],
      ["De Zeven Schaken", "Willy Vandersteen", "Album uit de Suske en Wiske-reeks.", "Werd door lezers genoemd als een van de favoriete albums uit de reeks.", "Onderdeel van de langlopende klassieke albumreeks van Willy Vandersteen."],
      ["De Brullende Berg", "Willy Vandersteen", "Album uit de Suske en Wiske-reeks.", "Werd door lezers genoemd als een van de favoriete albums uit de reeks.", "Onderdeel van de langlopende klassieke albumreeks van Willy Vandersteen."],
      ["Sjeik El Rojenbiet", "Willy Vandersteen", "Album uit de Suske en Wiske-reeks.", "Werd door lezers genoemd als een van de favoriete albums uit de reeks.", "Titel verwijst naar een fictief personage in het verhaal."],
      ["Rikki en Wiske", "Willy Vandersteen", "Vroeg album uit de Suske en Wiske-reeks.", "Behoort tot de meest gezochte klassieke albums onder verzamelaars.", "Een van de zeldzamere vroege drukken uit de reeks."],
    ],
  },
  {
    titel: "Top 10 Beste Kuifje-albums",
    categorieSlug: "strips-graphic-novels",
    omschrijving: "Albums uit de Kuifje-reeks van de Belgische tekenaar Hergé, een van de bekendste stripreeksen ter wereld.",
    scenePrompt: "a vintage travel-adventure comic style illustration with a rocket and exotic landscapes",
    items: [
      ["Kuifje in Amerika", "Hergé", "Album uit 1932.", "Een van de vroege Kuifje-albums, nog in zwart-wit getekend.", "Speelt zich af in de Verenigde Staten tijdens de tijd van de drooglegging."],
      ["De Blauwe Lotus", "Hergé", "Album uit 1936.", "Speelt zich af in China tijdens de Japanse bezetting van Mantsjoerije.", "Geldt als keerpunt in Hergés werk door de nauwkeurige research."],
      ["De Krab met de Gulden Scharen", "Hergé", "Album uit 1941.", "Introduceerde het personage kapitein Haddock.", "Vormde later de basis voor Kuifjes eerste internationale filmbewerking."],
      ["De Geheimzinnige Ster", "Hergé", "Album uit 1942.", "Draait om een expeditie naar een meteoriet.", "Een van de albums die tijdens de Duitse bezetting van België verscheen."],
      ["De Schat van Scharlaken Rackham", "Hergé", "Album uit 1944.", "Vervolg op Het Geheim van de Eenhoorn.", "Introduceerde professor Zonnebloem."],
      ["Kuifjes Reis naar de Maan", "Hergé", "Album uit 1954, tweede deel van een tweeluik.", "Beschreef een maanlanding jaren voordat die werkelijkheid werd.", "Bekend om de destijds ongewoon nauwkeurige technische details."],
      ["De Zaak Zonnebloem", "Hergé", "Album uit 1956.", "Speelt zich af tegen de achtergrond van de Koude Oorlog.", "Een van de meer politiek getinte Kuifje-albums."],
      ["Kuifje in Tibet", "Hergé", "Album uit 1960.", "Draait om de zoektocht naar een verdwenen vriend.", "Hergé noemde dit album zelf zijn persoonlijke favoriet."],
      ["De Juwelen van Bianca Castafiore", "Hergé", "Album uit 1963.", "Speelt zich vrijwel volledig af op kasteel Molensloot.", "Bevat, ongebruikelijk voor de reeks, geen verre reis of misdaadplot."],
      ["Kuifje en de Picaro's", "Hergé", "Album uit 1976.", "Het laatste door Hergé voltooide Kuifje-album.", "Speelt zich af in het fictieve Zuid-Amerikaanse San Theodoros."],
    ],
  },
  {
    titel: "Top 10 Beste Manga voor Beginners",
    categorieSlug: "strips-graphic-novels",
    omschrijving: "Populaire manga-series die zich goed lenen als eerste kennismaking met het genre.",
    scenePrompt: "a stack of Japanese manga volumes with dynamic action-style cover art on a shelf",
    items: [
      ["One Piece", "Eiichiro Oda", "Mangareeks, gestart in 1997.", "Een van de bestverkochte mangareeksen aller tijden.", "Volgt een piraat op zoek naar een legendarische schat."],
      ["Death Note", "Tsugumi Ohba en Takeshi Obata", "Mangareeks, verschenen tussen 2003 en 2006.", "Draait om een notitieboek waarmee de gebruiker mensen kan laten sterven.", "Werd meermaals bewerkt tot animeserie en live-actionfilms."],
      ["Naruto", "Masashi Kishimoto", "Mangareeks, verschenen tussen 1999 en 2014.", "Volgt een jonge ninja die naar erkenning verlangt.", "Een van de best verkochte mangareeksen wereldwijd."],
      ["Fullmetal Alchemist", "Hiromu Arakawa", "Mangareeks, verschenen tussen 2001 en 2010.", "Volgt twee broers die alchemie gebruiken om hun lichamen te herstellen.", "Won meerdere internationale prijzen voor beste manga."],
      ["Attack on Titan", "Hajime Isayama", "Mangareeks, verschenen tussen 2009 en 2021.", "Speelt zich af in een wereld bedreigd door reusachtige mensenetende wezens.", "Behoort tot de bestverkochte mangareeksen van de afgelopen vijftien jaar."],
      ["My Hero Academia", "Kohei Horikoshi", "Mangareeks, gestart in 2014.", "Speelt zich af in een wereld waar de meeste mensen superkrachten hebben.", "Een van de populairste hedendaagse mangareeksen."],
      ["Demon Slayer", "Koyoharu Gotouge", "Mangareeks, verschenen tussen 2016 en 2020.", "Volgt een jongen die zijn zus, veranderd in een demon, probeert te redden.", "De bijbehorende animefilm werd een van de best verkochte Japanse films ooit."],
      ["Dragon Ball", "Akira Toriyama", "Mangareeks, verschenen tussen 1984 en 1995.", "Volgt de avonturen van Son Goku.", "Een van de invloedrijkste mangareeksen op het bredere genre."],
      ["Spy x Family", "Tatsuya Endo", "Mangareeks, gestart in 2019.", "Volgt een spion, een huurmoordenares en een telepathisch kind die een nepgezin vormen.", "Werd binnen enkele jaren wereldwijd populair."],
      ["Chainsaw Man", "Tatsuki Fujimoto", "Mangareeks, gestart in 2018.", "Combineert horror en actie rond een jongen die met een duivel kan versmelten.", "Kreeg in 2022 een bekroonde animebewerking."],
    ],
  },
  {
    titel: "Top 10 Beste Superheldenstrips",
    categorieSlug: "strips-graphic-novels",
    omschrijving: "Stripverhalen die het superheldengenre hebben gedefinieerd of heruitgevonden.",
    scenePrompt: "a dramatic silhouette of a superhero against a comic-book style burst of color",
    items: [
      ["Watchmen", "Alan Moore en Dave Gibbons", "Graphic novel, verschenen tussen 1986 en 1987.", "Herziet het superheldengenre op realistische, complexe wijze.", "Stond in 2005 op de lijst van Time's honderd beste Engelstalige romans sinds 1923."],
      ["Batman: The Dark Knight Returns", "Frank Miller", "Graphic novel uit 1986.", "Beschrijft een oudere, teruggekeerde Batman.", "Beïnvloedde de latere, donkerdere toon van veel Batman-verhalen."],
      ["Batman: Year One", "Frank Miller en David Mazzucchelli", "Stripverhaal uit 1987.", "Herschrijft de oorsprong van Batman.", "Beïnvloedde latere filmbewerkingen van het personage."],
      ["X-Men: Days of Future Past", "Chris Claremont en John Byrne", "Stripverhaal uit 1981.", "Speelt zich af in een dystopische toekomst waarin mutanten worden vervolgd.", "Vormde de losse basis voor de gelijknamige film uit 2014."],
      ["Superman: Red Son", "Mark Millar", "Stripverhaal uit 2003.", "Verbeeldt een Superman die als baby in de Sovjet-Unie landt in plaats van in Kansas.", "Een van de bekendste alternatieve versies van het personage."],
      ["The Killing Joke", "Alan Moore en Brian Bolland", "Stripverhaal uit 1988.", "Behandelt de oorsprong van de Joker.", "Beïnvloedde latere filmbewerkingen van het personage aanzienlijk."],
      ["Civil War", "Mark Millar", "Stripreeks, verschenen tussen 2006 en 2007.", "Verdeelt superhelden in twee kampen rond overheidsregulering.", "Vormde de losse basis voor de gelijknamige Marvel-film uit 2016."],
      ["Kingdom Come", "Mark Waid en Alex Ross", "Stripverhaal uit 1996.", "Speelt zich af in een toekomst waarin een nieuwe generatie superhelden minder terughoudend is met geweld.", "Getekend met geschilderde platen in plaats van traditionele inkttekeningen."],
      ["All-Star Superman", "Grant Morrison en Frank Quitely", "Stripreeks, verschenen tussen 2005 en 2008.", "Behandelt de laatste maanden van Supermans leven.", "Wordt door veel fans gezien als een van de beste Superman-verhalen ooit."],
      ["Marvels", "Kurt Busiek en Alex Ross", "Stripreeks uit 1994.", "Vertelt de geschiedenis van Marvel-superhelden vanuit het perspectief van een gewone fotograaf.", "Getekend met geschilderde, fotorealistische platen."],
    ],
  },
  // --- Studieboeken ---
  {
    titel: "Top 10 Beste Boeken over Studeren en Leren",
    categorieSlug: "studieboeken",
    omschrijving: "Boeken over effectieve leerstrategieën, gebaseerd op onderzoek naar geheugen en leren.",
    scenePrompt: "an organized study desk with color-coded notes, highlighters and an open textbook",
    items: [
      ["Make It Stick", "Peter Brown, Henry Roediger en Mark McDaniel", "Boek uit 2014.", "Bundelt cognitiewetenschappelijk onderzoek naar effectief leren.", "Pleit onder meer voor actief ophalen van kennis in plaats van herlezen."],
      ["How to Read a Book", "Mortimer Adler", "Boek uit 1940.", "Beschrijft verschillende niveaus van actief lezen.", "Werd in 1972 herzien samen met Charles Van Doren."],
      ["A Mind for Numbers", "Barbara Oakley", "Boek uit 2014.", "Richt zich op het leren van wiskunde en technische vakken.", "Vormde mede de basis voor de populaire online cursus Learning How to Learn."],
      ["Deep Work", "Cal Newport", "Boek uit 2016.", "Pleit voor langere periodes van geconcentreerd werken zonder afleiding.", "Newport is hoogleraar computerwetenschappen aan Georgetown University."],
      ["Peak: Secrets from the New Science of Expertise", "Anders Ericsson en Robert Pool", "Boek uit 2016.", "Onderzoekt hoe doelgerichte oefening tot expertise leidt.", "Ericssons onderzoek vormde eerder de basis voor de bekende 10.000-uurregel."],
      ["Ultralearning", "Scott Young", "Boek uit 2019.", "Beschrijft strategieën voor intensief zelfstandig leren.", "Gebaseerd op Youngs eigen experimenten met versneld leren."],
      ["Grit", "Angela Duckworth", "Boek uit 2016.", "Onderzoekt doorzettingsvermogen als voorspeller van succes.", "Gebaseerd op Duckworths psychologisch onderzoek aan de University of Pennsylvania."],
      ["Mindset", "Carol Dweck", "Boek uit 2006.", "Onderscheidt een vaste en een groeigerichte mindset.", "Dweck is hoogleraar psychologie aan Stanford University."],
      ["How We Learn", "Benedict Carey", "Boek uit 2014.", "Bundelt wetenschappelijk onderzoek naar leren op toegankelijke wijze.", "Carey werkte als wetenschapsjournalist voor The New York Times."],
      ["Atomic Habits", "James Clear", "Boek uit 2018.", "Beschrijft hoe kleine, herhaalde gewoontes tot grote verandering leiden, ook bij studeren.", "Verkocht wereldwijd meer dan twintig miljoen exemplaren."],
    ],
  },
  {
    titel: "Top 10 Beste Naslagwerken",
    categorieSlug: "studieboeken",
    omschrijving: "Woordenboeken en encyclopedieën die als vast referentiewerk worden gebruikt, in Nederland en daarbuiten.",
    scenePrompt: "a heavy leather-bound reference book open on a library table with a magnifying glass",
    items: [
      ["Van Dale Groot Woordenboek van de Nederlandse Taal", "Van Dale (redactie)", "Nederlands verklarend woordenboek, oorspronkelijk uitgegeven in 1864.", "Vernoemd naar samensteller Johan Hendrik van Dale.", "Geldt als het standaardwoordenboek van de Nederlandse taal."],
      ["Winkler Prins", "Diverse redacteuren", "Nederlandse encyclopedie, voor het eerst uitgegeven in 1870.", "Verscheen sindsdien in meerdere, steeds uitgebreidere edities.", "Een van de bekendste Nederlandstalige encyclopedieën."],
      ["Binas", "Diverse redacteuren", "Tabellenboek voor de exacte vakken op Nederlandse middelbare scholen.", "Wordt gebruikt bij onder meer natuurkunde, scheikunde en biologie.", "De naam is een samentrekking van Biologie, Natuurkunde, Algemene chemie en Scheikunde."],
      ["Encyclopaedia Britannica", "Diverse redacteuren", "Engelstalige encyclopedie, voor het eerst uitgegeven in 1768.", "Een van de oudste nog bestaande encyclopedieën ter wereld.", "Verscheen lange tijd in gedrukte vorm, tegenwoordig vooral digitaal."],
      ["Merriam-Webster's Collegiate Dictionary", "Merriam-Webster (redactie)", "Amerikaans verklarend woordenboek.", "Gebaseerd op het werk van Noah Webster uit de negentiende eeuw.", "Behoort tot de meest gebruikte woordenboeken in de Verenigde Staten."],
      ["The Elements of Style", "William Strunk Jr. en E.B. White", "Schrijfgids, oorspronkelijk uit 1959.", "Geeft beknopte regels voor helder Engels schrijven.", "Behoort tot de meest gebruikte schrijfgidsen in de Verenigde Staten."],
      ["Roget's Thesaurus", "Peter Mark Roget", "Engelstalig synoniemenwoordenboek, voor het eerst uitgegeven in 1852.", "Organiseert woorden op betekenis in plaats van alfabet.", "De naam Roget wordt in het Engels inmiddels gebruikt als synoniem voor thesaurus."],
      ["Oxford English Dictionary", "Diverse redacteuren", "Engels verklarend woordenboek, de eerste volledige editie verscheen in 1928.", "Geldt als het meest uitgebreide woordenboek van de Engelse taal.", "Wordt doorlopend bijgewerkt met nieuwe woorden."],
      ["Prisma Woordenboek", "Diverse redacteuren", "Reeks compacte Nederlandse woordenboeken.", "Veelgebruikt binnen het Nederlandse onderwijs.", "Verschijnt in edities voor meerdere talencombinaties."],
      ["Kramers Woordenboek", "Diverse redacteuren", "Nederlandse woordenboekenreeks.", "Bestaat in edities voor meerdere talencombinaties.", "Een van de bekende merken binnen Nederlandse schoolwoordenboeken."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken over Sneller Lezen",
    categorieSlug: "studieboeken",
    omschrijving: "Boeken over leestechnieken en aanverwante leerstrategieën om efficiënter door tekst heen te komen.",
    scenePrompt: "a blurred motion effect over an open book suggesting fast reading, dynamic study atmosphere",
    items: [
      ["How to Read a Book", "Mortimer Adler", "Boek uit 1940.", "Beschrijft verschillende niveaus van actief lezen.", "Werd in 1972 herzien samen met Charles Van Doren."],
      ["The Speed Reading Book", "Tony Buzan", "Boek uit 1971.", "Introduceert technieken om leessnelheid te verhogen.", "Buzan ontwikkelde ook de bekende mindmap-methode."],
      ["Breakthrough Rapid Reading", "Peter Kump", "Boek uit 1998.", "Richt zich specifiek op het vergroten van leessnelheid.", "Gebaseerd op decennialange training-ervaring van de auteur."],
      ["Make It Stick", "Peter Brown, Henry Roediger en Mark McDaniel", "Boek uit 2014.", "Bundelt cognitiewetenschappelijk onderzoek naar effectief leren.", "Pleit onder meer voor actief ophalen van kennis in plaats van herlezen."],
      ["A Mind for Numbers", "Barbara Oakley", "Boek uit 2014.", "Richt zich op het leren van wiskunde en technische vakken.", "Vormde mede de basis voor de populaire online cursus Learning How to Learn."],
      ["How We Learn", "Benedict Carey", "Boek uit 2014.", "Bundelt wetenschappelijk onderzoek naar leren op toegankelijke wijze.", "Carey werkte als wetenschapsjournalist voor The New York Times."],
      ["Ultralearning", "Scott Young", "Boek uit 2019.", "Beschrijft strategieën voor intensief zelfstandig leren.", "Gebaseerd op Youngs eigen experimenten met versneld leren."],
      ["Deep Work", "Cal Newport", "Boek uit 2016.", "Pleit voor langere periodes van geconcentreerd werken zonder afleiding.", "Newport is hoogleraar computerwetenschappen aan Georgetown University."],
      ["Peak: Secrets from the New Science of Expertise", "Anders Ericsson en Robert Pool", "Boek uit 2016.", "Onderzoekt hoe doelgerichte oefening tot expertise leidt.", "Ericssons onderzoek vormde eerder de basis voor de bekende 10.000-uurregel."],
      ["Atomic Habits", "James Clear", "Boek uit 2018.", "Beschrijft hoe kleine, herhaalde gewoontes tot grote verandering leiden, ook bij studeren.", "Verkocht wereldwijd meer dan twintig miljoen exemplaren."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken voor Nederlands op School",
    categorieSlug: "studieboeken",
    omschrijving: "Nederlandstalige romans die veelvuldig terugkomen op literatuurlijsten van middelbare scholen.",
    scenePrompt: "a school desk with a Dutch literature novel and reading notes, classroom atmosphere",
    items: [
      ["Het Achterhuis", "Anne Frank", "Dagboek van Anne Frank, geschreven tijdens haar onderduikperiode.", "Voor het eerst uitgegeven in 1947, twee jaar na haar dood.", "Behoort tot de vaste literatuurlijst op Nederlandse middelbare scholen."],
      ["Kruistocht in Spijkerbroek", "Thea Beckman", "Kinderboek uit 1973.", "Een jongen reist per ongeluk terug naar de dertiende eeuw.", "Wordt veel gebruikt in de onderbouw van het voortgezet onderwijs."],
      ["Oorlogswinter", "Jan Terlouw", "Roman uit 1972.", "Speelt zich af in de laatste maanden van de Tweede Wereldoorlog in een Nederlands dorp.", "Behoort tot de vaste literatuurlijst op Nederlandse middelbare scholen."],
      ["Turks Fruit", "Jan Wolkers", "Roman uit 1969.", "Vertelt het verhaal van een beeldhouwer en zijn relatie met zijn vrouw Olga.", "Wordt veel gelezen in de bovenbouw vanwege de expliciete thematiek."],
      ["De Aanslag", "Harry Mulisch", "Roman uit 1982.", "Het verhaal draait om de gevolgen van een aanslag op een Duitse officier tijdens de Tweede Wereldoorlog.", "Behoort tot de vaste literatuurlijst op Nederlandse middelbare scholen."],
      ["Ciske de Rat", "Piet Bakker", "Roman, oorspronkelijk verschenen in de jaren veertig.", "Volgt een probleemjongen in de Amsterdamse volksbuurten.", "Werd meermaals verfilmd, onder meer in 1984."],
      ["Terug naar Oegstgeest", "Jan Wolkers", "Roman uit 1965.", "Beschrijft Wolkers' jeugd in Oegstgeest.", "Wordt vaak gelezen als introductie op Wolkers' bredere oeuvre."],
      ["Kort Amerikaans", "Jan Wolkers", "Roman uit 1962.", "Debuutroman van Jan Wolkers.", "Behandelt de naoorlogse jeugd van de hoofdpersoon."],
      ["Publieke Werken", "Thomas Rosenboom", "Roman uit 1999.", "Speelt zich af in het negentiende-eeuwse Amsterdam rond de aanleg van het Rijksmuseum.", "Bekroond met de Libris Literatuur Prijs en de AKO Literatuurprijs."],
      ["Bezonken Rood", "Jeroen Brouwers", "Roman uit 1981.", "Gaat over de jeugd van de verteller in een Japans interneringskamp op Java tijdens de Tweede Wereldoorlog.", "Bekroond met de Multatuliprijs."],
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

  console.log("\nKlaar! Batch 5 (Zelfhulp, Poëzie, Strips, Studieboeken) toegevoegd.");
}

main();
