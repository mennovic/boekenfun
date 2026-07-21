// Werkt de eerste 10 lijstjes bij: auteur in de itemnaam, omschrijving uitgebreid
// naar 3 korte feitelijke zinnen (zelfde schrijfstijl: geen je/wij, geen em-dash,
// geen hypewoorden). Matcht bestaande items op hun huidige (nog auteurloze) naam.
// Run met: node scripts/update-batch1.mjs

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

// items: [huidige naam, auteur, feit1, feit2, feit3]
const LIJSTJES = [
  {
    titel: "Top 10 Beste Nederlandse Romans Aller Tijden",
    items: [
      ["Max Havelaar", "Multatuli", "Geschreven door Multatuli, pseudoniem van Eduard Douwes Dekker.", "Gepubliceerd in 1860.", "De roman bekritiseert misstanden in het Nederlands koloniale bestuur op Java."],
      ["De Aanslag", "Harry Mulisch", "Roman uit 1982.", "Het verhaal draait om de gevolgen van een aanslag op een Duitse officier tijdens de Tweede Wereldoorlog.", "De verfilming uit 1986 won een Oscar voor beste niet-Engelstalige film."],
      ["De Ontdekking van de Hemel", "Harry Mulisch", "Roman van Harry Mulisch, verschenen in 1992.", "Het boek combineert filosofische en religieuze thema's met een verhaal over vriendschap.", "Werd in 2001 verfilmd onder dezelfde titel."],
      ["Turks Fruit", "Jan Wolkers", "Roman uit 1969.", "Vertelt het verhaal van een beeldhouwer en zijn relatie met zijn vrouw Olga.", "In 1973 verfilmd door Paul Verhoeven, met Rutger Hauer en Monique van de Ven."],
      ["De Avonden", "Gerard Reve", "Debuutroman van Gerard Reve, gepubliceerd in 1947.", "Beschrijft tien avonden uit het leven van de jonge kantoorbediende Frits van Egters.", "Geldt als een van de belangrijkste naoorlogse Nederlandse romans."],
      ["Bezonken Rood", "Jeroen Brouwers", "Roman uit 1981.", "Gaat over de jeugd van de verteller in een Japans interneringskamp op Java tijdens de Tweede Wereldoorlog.", "Bekroond met de Multatuliprijs."],
      ["Het Diner", "Herman Koch", "Roman uit 2009.", "Volgt twee echtparen tijdens een etentje waarbij een ernstig misdrijf van hun kinderen ter sprake komt.", "Vertaald in meer dan dertig talen."],
      ["Oeroeg", "Hella Haasse", "Debuutroman van Hella Haasse uit 1948.", "Vertelt over de vriendschap tussen een Nederlandse jongen en een Javaanse jongen in Nederlands-Indië.", "Wordt beschouwd als een van de eerste Nederlandse romans over het koloniale verleden."],
      ["Bint", "Ferdinand Bordewijk", "Roman van Ferdinand Bordewijk uit 1934.", "Speelt zich af op een strenge kostschool onder leiding van directeur Bint.", "Geschreven in Bordewijks kenmerkende zakelijke, sobere stijl."],
      ["Publieke Werken", "Thomas Rosenboom", "Roman uit 1999.", "Speelt zich af in het negentiende-eeuwse Amsterdam rond de aanleg van het Rijksmuseum.", "Bekroond met de Libris Literatuur Prijs en de AKO Literatuurprijs."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken die Iedereen Moet Lezen",
    items: [
      ["1984", "George Orwell", "Roman van George Orwell, gepubliceerd in 1949.", "Beschrijft een totalitaire toekomststaat onder constant toezicht van “Big Brother”.", "Begrippen als newspeak en Big Brother uit het boek zijn onderdeel geworden van het dagelijks taalgebruik."],
      ["Het Achterhuis", "Anne Frank", "Dagboek van Anne Frank, geschreven tijdens haar onderduikperiode.", "Voor het eerst uitgegeven in 1947, twee jaar na haar dood.", "Inmiddels vertaald in meer dan zestig talen."],
      ["To Kill a Mockingbird", "Harper Lee", "Roman uit 1960.", "Speelt zich af in het zuiden van de Verenigde Staten en behandelt racisme en onrecht.", "Won in 1961 de Pulitzerprijs."],
      ["Pride and Prejudice", "Jane Austen", "Roman van Jane Austen, verschenen in 1813.", "Draait om de relatie tussen Elizabeth Bennet en Mr. Darcy.", "Werd aanvankelijk anoniem gepubliceerd."],
      ["Crime and Punishment", "Fjodor Dostojevski", "Roman van Fjodor Dostojevski, gepubliceerd in 1866.", "Volgt de student Raskolnikov na een moord die hij pleegt.", "Geldt als een van de grondleggers van de psychologische roman."],
      ["One Hundred Years of Solitude", "Gabriel García Márquez", "Roman uit 1967.", "Vertelt de geschiedenis van de familie Buendía in het fictieve dorp Macondo.", "García Márquez ontving in 1982 de Nobelprijs voor Literatuur."],
      ["The Great Gatsby", "F. Scott Fitzgerald", "Roman van F. Scott Fitzgerald, verschenen in 1925.", "Speelt zich af tijdens de roaring twenties in de Verenigde Staten.", "Werd bij verschijning matig ontvangen en pas na Fitzgeralds dood als klassieker erkend."],
      ["Brave New World", "Aldous Huxley", "Roman van Aldous Huxley uit 1932.", "Beschrijft een toekomstmaatschappij gebaseerd op genetische manipulatie en conditionering.", "Wordt vaak samen met 1984 genoemd als grondlegger van het dystopische genre."],
      ["Frankenstein", "Mary Shelley", "Roman van Mary Shelley, voor het eerst gepubliceerd in 1818.", "Vertelt het verhaal van wetenschapper Victor Frankenstein en het wezen dat hij creëert.", "Shelley schreef het boek toen ze achttien jaar oud was."],
      ["Don Quichot", "Miguel de Cervantes", "Roman van Miguel de Cervantes, in twee delen verschenen in 1605 en 1615.", "Volgt de avonturen van de aan ridderromans verslaafde Don Quichot en zijn schildknaap Sancho Panza.", "Geldt als een van de eerste moderne romans."],
    ],
  },
  {
    titel: "Top 10 Beste Klassiekers uit de Wereldliteratuur",
    items: [
      ["De Odyssee", "Homerus", "Episch gedicht toegeschreven aan Homerus, ontstaan rond de achtste eeuw voor Christus.", "Beschrijft de terugreis van held Odysseus na de Trojaanse oorlog.", "Bestaat uit vierentwintig boeken in dichtvorm."],
      ["Oorlog en Vrede", "Lev Tolstoj", "Roman van Lev Tolstoj, gepubliceerd tussen 1865 en 1869.", "Volgt meerdere Russische adellijke families tijdens de napoleontische oorlogen.", "Geldt als een van de langste klassieke romans, met meer dan duizend pagina's."],
      ["Anna Karenina", "Lev Tolstoj", "Roman van Lev Tolstoj uit 1877.", "Vertelt het verhaal van een buitenechtelijke affaire in het negentiende-eeuwse Rusland.", "De openingszin over gelukkige en ongelukkige gezinnen behoort tot de bekendste uit de literatuur."],
      ["Madame Bovary", "Gustave Flaubert", "Roman van Gustave Flaubert, verschenen in 1857.", "Vertelt over Emma Bovary, die verstrikt raakt in overspel en schulden.", "Flaubert werd na publicatie vervolgd wegens vermeende zedenschennis, maar vrijgesproken."],
      ["Ulysses", "James Joyce", "Roman van James Joyce, gepubliceerd in 1922.", "Beschrijft één dag, 16 juni 1904, uit het leven van Leopold Bloom in Dublin.", "Staat bekend om het gebruik van de stream-of-consciousness-techniek."],
      ["De Goddelijke Komedie", "Dante Alighieri", "Gedicht van Dante Alighieri, geschreven tussen 1308 en 1320.", "Beschrijft een reis door de hel, de louteringsberg en het paradijs.", "Bestaat uit drie delen: Inferno, Purgatorio en Paradiso."],
      ["Moby-Dick", "Herman Melville", "Roman van Herman Melville uit 1851.", "Vertelt over kapitein Ahabs obsessieve jacht op de witte walvis Moby Dick.", "Werd bij verschijning matig verkocht en pas in de twintigste eeuw als meesterwerk erkend."],
      ["Wuthering Heights", "Emily Brontë", "Roman van Emily Brontë, verschenen in 1847.", "Draait om de destructieve liefde tussen Heathcliff en Catherine Earnshaw.", "Het enige voltooide boek van Brontë, die een jaar na publicatie overleed."],
      ["De Gebroeders Karamazov", "Fjodor Dostojevski", "Roman van Fjodor Dostojevski, voltooid in 1880.", "Behandelt de moord op vader Karamazov en de gevolgen voor zijn drie zonen.", "Dostojevski overleed enkele maanden na voltooiing van het boek."],
      ["Faust", "Johann Wolfgang von Goethe", "Toneelwerk van Johann Wolfgang von Goethe, het eerste deel verscheen in 1808.", "Vertelt over geleerde Faust, die een pact sluit met de duivel Mephistopheles.", "Goethe werkte er, met onderbrekingen, meer dan zestig jaar aan."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van Nederlandse Auteurs",
    items: [
      ["De Tolk van Java", "Alfred Birney", "Roman uit 2016.", "Gebaseerd op het leven van de vader van de auteur, een voormalig KNIL-militair.", "Bekroond met de Libris Literatuur Prijs in 2017."],
      ["Grand Hotel Europa", "Ilja Leonard Pfeijffer", "Roman van Ilja Leonard Pfeijffer, verschenen in 2018.", "Gaat over massatoerisme en de teloorgang van authentiek Europa.", "Werd genomineerd voor de Libris Literatuur Prijs."],
      ["De Avond is Ongemak", "Marieke Lucas Rijneveld", "Debuutroman uit 2018.", "Vertelt over een boerengezin dat wordt getroffen door de dood van een zoon.", "De Engelse vertaling won in 2020 de International Booker Prize."],
      ["Kluizenaars", "Ilja Leonard Pfeijffer", "Roman van Ilja Leonard Pfeijffer uit 2021.", "Vervolg op Grand Hotel Europa, opnieuw gesitueerd in Genua.", "Combineert essayistische passages met een liefdesverhaal."],
      ["Bonita Avenue", "Peter Buwalda", "Debuutroman van Peter Buwalda uit 2010.", "Volgt een hoogleraar en zijn ontspoorde gezin over drie generaties.", "Werd genomineerd voor de Libris Literatuur Prijs en internationaal vertaald."],
      ["Joe Speedboot", "Tommy Wieringa", "Roman van Tommy Wieringa uit 2005.", "Vertelt over de vriendschap tussen de verlamde Frankie en de energieke Joe Speedboot.", "Behoort tot de meest verkochte Nederlandse literaire romans van de jaren 2000."],
      ["Tirza", "Arnon Grunberg", "Roman van Arnon Grunberg, verschenen in 2006.", "Volgt een vader die geobsedeerd raakt door zijn dochter Tirza.", "Won de AKO Literatuurprijs en de Gouden Uil."],
      ["Komt een Vrouw bij de Dokter", "Kluun", "Roman van Kluun, verschenen in 2003.", "Behandelt de ziekte en het overlijden van de vrouw van de hoofdpersoon.", "Werd in 2009 verfilmd met Barry Atsma en Angela Schijf."],
      ["De Nederlandse Maagd", "Marente de Moor", "Roman uit 2010.", "Speelt zich af in Duitsland in de aanloop naar de Tweede Wereldoorlog, rond een schermschool.", "Bekroond met de AKO Literatuurprijs."],
      ["Wij Zijn Licht", "Gerda Blees", "Roman uit 2020.", "Gebaseerd op een zaak rond een dodelijke vastenkuur binnen een geloofsgemeenschap.", "Genomineerd voor de Libris Literatuur Prijs."],
    ],
  },
  {
    titel: "Top 10 Beste Historische Romans",
    items: [
      ["De Naam van de Roos", "Umberto Eco", "Roman uit 1980.", "Speelt zich af in een klooster in de veertiende eeuw, rond een reeks moorden.", "Werd in 1986 verfilmd met Sean Connery in de hoofdrol."],
      ["Q", "Luther Blissett", "Roman uit 1999 van het Italiaanse schrijverscollectief Luther Blissett.", "Speelt zich af tijdens de Reformatie in zestiende-eeuws Europa.", "Het pseudoniem Luther Blissett werd later vervangen door Wu Ming."],
      ["Girl with a Pearl Earring", "Tracy Chevalier", "Roman uit 1999.", "Geïnspireerd op het gelijknamige schilderij van Johannes Vermeer.", "Speelt zich af in het zeventiende-eeuwse Delft."],
      ["The Book Thief", "Markus Zusak", "Roman uit 2005.", "Speelt zich af in Duitsland tijdens de Tweede Wereldoorlog en wordt verteld vanuit het perspectief van de Dood.", "Werd in 2013 verfilmd."],
      ["All the Light We Cannot See", "Anthony Doerr", "Roman uit 2014.", "Volgt een blind Frans meisje en een Duitse soldaat tijdens de Tweede Wereldoorlog.", "Won in 2015 de Pulitzerprijs."],
      ["Wolf Hall", "Hilary Mantel", "Roman uit 2009.", "Speelt zich af aan het hof van Hendrik VIII, gezien vanuit het perspectief van Thomas Cromwell.", "Won in 2009 de Booker Prize."],
      ["Memoirs of a Geisha", "Arthur Golden", "Roman uit 1997.", "Vertelt het levensverhaal van een geisha in Japan in de twintigste eeuw.", "Werd in 2005 verfilmd."],
      ["De Pilaren van de Aarde", "Ken Follett", "Roman uit 1989.", "Speelt zich af in de twaalfde eeuw, rond de bouw van een kathedraal in een fictief Engels stadje.", "Kreeg meerdere vervolgdelen, waaronder Wereld Zonder Einde."],
      ["Birdsong", "Sebastian Faulks", "Roman uit 1993.", "Speelt zich af tijdens de Eerste Wereldoorlog, deels in de loopgraven van Frankrijk.", "Wordt in Groot-Brittannië veelvuldig gebruikt op scholen."],
      ["Oorlogswinter", "Jan Terlouw", "Roman uit 1972.", "Speelt zich af in de laatste maanden van de Tweede Wereldoorlog in een Nederlands dorp.", "Werd in 2008 verfilmd onder dezelfde titel."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken die Verfilmd Zijn",
    items: [
      ["The Lord of the Rings", "J.R.R. Tolkien", "Roman uit 1954-1955.", "Verdeeld over drie delen: The Fellowship of the Ring, The Two Towers en The Return of the King.", "Verfilmd door Peter Jackson tussen 2001 en 2003, met in totaal zeventien Oscars voor de trilogie."],
      ["Harry Potter and the Philosopher's Stone", "J.K. Rowling", "Roman uit 1997.", "Het eerste deel van de zevendelige Harry Potter-reeks.", "Verfilmd in 2001, het begin van een filmreeks van acht delen."],
      ["The Godfather", "Mario Puzo", "Roman uit 1969.", "Vertelt over de maffiafamilie Corleone in New York.", "Verfilmd in 1972 door Francis Ford Coppola, met Marlon Brando en Al Pacino."],
      ["Jaws", "Peter Benchley", "Roman uit 1974.", "Gaat over een badplaats die wordt geterroriseerd door een grote witte haai.", "In 1975 verfilmd door Steven Spielberg, wat gold als de eerste zomerblockbuster."],
      ["Forrest Gump", "Winston Groom", "Roman uit 1986.", "Volgt het leven van de licht verstandelijk beperkte Forrest Gump door meerdere decennia Amerikaanse geschiedenis.", "Verfilmd in 1994, met Tom Hanks in de hoofdrol."],
      ["The Shining", "Stephen King", "Roman uit 1977.", "Speelt zich af in het afgelegen Overlook Hotel tijdens de winter.", "Verfilmd in 1980 door Stanley Kubrick, met Jack Nicholson."],
      ["Fight Club", "Chuck Palahniuk", "Roman uit 1996.", "Draait om een ondergrondse vechtclub die uitgroeit tot een anarchistische beweging.", "Verfilmd in 1999 met Brad Pitt en Edward Norton."],
      ["The Fault in Our Stars", "John Green", "Roman uit 2012.", "Vertelt over twee tieners met kanker die verliefd op elkaar worden.", "Verfilmd in 2014."],
      ["No Country for Old Men", "Cormac McCarthy", "Roman uit 2005.", "Speelt zich af in Texas rond een drugsdeal die uit de hand loopt.", "Verfilmd in 2007 door Joel en Ethan Coen, met vier Oscars als resultaat."],
      ["The Help", "Kathryn Stockett", "Roman uit 2009.", "Speelt zich af in de jaren zestig en beschrijft het leven van Afro-Amerikaanse huishoudsters in Mississippi.", "Verfilmd in 2011."],
    ],
  },
  {
    titel: "Top 10 Beste Boeken van de Laatste 10 Jaar",
    items: [
      ["Where the Crawdads Sing", "Delia Owens", "Debuutroman van Delia Owens, verschenen in 2018.", "Speelt zich af in de moerassen van North Carolina en combineert een moordmysterie met een coming-of-age-verhaal.", "Werd in 2022 verfilmd."],
      ["Normal People", "Sally Rooney", "Roman van Sally Rooney uit 2018.", "Volgt de aan- en afkalvende relatie tussen twee Ierse studenten.", "Werd in 2020 bewerkt tot een televisieserie."],
      ["The Midnight Library", "Matt Haig", "Roman van Matt Haig uit 2020.", "Gaat over een vrouw die tussen leven en dood de kans krijgt andere levens uit te proberen.", "Stond wekenlang op de bestsellerlijst van The New York Times."],
      ["Demon Copperhead", "Barbara Kingsolver", "Roman uit 2022.", "Herschrijving van Charles Dickens' David Copperfield, gesitueerd in het hedendaagse Appalachengebied.", "Won in 2023 de Pulitzerprijs."],
      ["Lessons in Chemistry", "Bonnie Garmus", "Debuutroman van Bonnie Garmus, verschenen in 2022.", "Speelt zich af in de jaren zestig en gaat over een scheikundige die een kookprogramma presenteert.", "Werd in 2023 bewerkt tot een televisieserie."],
      ["The Seven Husbands of Evelyn Hugo", "Taylor Jenkins Reid", "Roman van Taylor Jenkins Reid uit 2017.", "Vertelt het levensverhaal van een fictieve Hollywoodster via haar zeven huwelijken.", "Werd mede populair dankzij het platform TikTok."],
      ["Circe", "Madeline Miller", "Roman van Madeline Miller uit 2018.", "Herschrijft het verhaal van de tovenares Circe uit de Griekse mythologie.", "Werd genomineerd voor de Women's Prize for Fiction."],
      ["Klara and the Sun", "Kazuo Ishiguro", "Roman uit 2021.", "Verteld vanuit het perspectief van een kunstmatig intelligente metgezel.", "Ishiguro ontving in 2017 de Nobelprijs voor Literatuur."],
      ["Tomorrow, and Tomorrow, and Tomorrow", "Gabrielle Zevin", "Roman van Gabrielle Zevin uit 2022.", "Volgt twee vrienden die samen videogames ontwikkelen over meerdere decennia.", "Werd door meerdere Amerikaanse media uitgeroepen tot boek van het jaar."],
      ["Het Smelt", "Lize Spit", "Debuutroman van Lize Spit uit 2016.", "Speelt zich af in een Vlaams dorp en combineert jeugdherinneringen met een duister geheim.", "Vertaald in meer dan twintig talen."],
    ],
  },
  {
    titel: "Top 10 Beste Debuutromans",
    items: [
      ["Eragon", "Christopher Paolini", "Debuutroman van Christopher Paolini.", "In 2002 in eigen beheer uitgegeven, later opgepikt door uitgeverij Knopf.", "Paolini was vijftien jaar oud toen hij begon met schrijven."],
      ["Twilight", "Stephenie Meyer", "Debuutroman van Stephenie Meyer, verschenen in 2005.", "Vertelt over de relatie tussen tienermeisje Bella Swan en de vampier Edward Cullen.", "Kreeg drie vervolgdelen en werd verfilmd in vijf delen."],
      ["Fifty Shades of Grey", "E.L. James", "Debuutroman van E.L. James, verschenen in 2011.", "Begon als fanfictie gebaseerd op de Twilight-reeks.", "Een van de bestverkochte boeken van het decennium."],
      ["Sharp Objects", "Gillian Flynn", "Debuutroman van Gillian Flynn, verschenen in 2006.", "Volgt een journaliste die terugkeert naar haar geboortestad om een moordzaak te onderzoeken.", "Werd in 2018 bewerkt tot een televisieserie met Amy Adams."],
      ["The Curious Incident of the Dog in the Night-Time", "Mark Haddon", "Eerste roman voor volwassenen van Mark Haddon, verschenen in 2003.", "Verteld vanuit het perspectief van een jongen met autistische kenmerken.", "Won onder meer de Whitbread Book of the Year Award."],
      ["Bonita Avenue", "Peter Buwalda", "Debuutroman van Peter Buwalda uit 2010.", "Won de Vrouw & Kultuur Debutantenprijs en werd genomineerd voor de Libris Literatuur Prijs.", "Internationaal vertaald in meer dan twintig talen."],
      ["Oeroeg", "Hella Haasse", "Debuutroman van Hella Haasse uit 1948.", "Vertelt over de vriendschap tussen een Nederlandse jongen en een Javaanse jongen.", "Behoort tot de vaste literatuurlijst op Nederlandse middelbare scholen."],
      ["The Kite Runner", "Khaled Hosseini", "Debuutroman van Khaled Hosseini, verschenen in 2003.", "Speelt zich af in Afghanistan, van de jaren zeventig tot na de opkomst van de Taliban.", "Werd in 2007 verfilmd."],
      ["White Teeth", "Zadie Smith", "Debuutroman van Zadie Smith uit 2000.", "Volgt meerdere generaties van twee Londense families met verschillende achtergronden.", "Smith schreef het boek grotendeels tijdens haar studie in Cambridge."],
      ["The Secret History", "Donna Tartt", "Debuutroman van Donna Tartt, gepubliceerd in 1992.", "Volgt een groep klassieke-talenstudenten die betrokken raken bij een moord.", "Geldt als een van de eerste dark-academia-romans."],
    ],
  },
  {
    titel: "Top 10 Beste Thrillers Aller Tijden",
    items: [
      ["The Silence of the Lambs", "Thomas Harris", "Roman uit 1988.", "Volgt FBI-agente Clarice Starling en haar gesprekken met de gevangen psychiater Hannibal Lecter.", "De verfilming uit 1991 won vijf Oscars, waaronder beste film."],
      ["Gone Girl", "Gillian Flynn", "Roman van Gillian Flynn uit 2012.", "Draait om de verdwijning van Amy Dunne, verteld vanuit twee verschillende perspectieven.", "Werd in 2014 verfilmd met Ben Affleck en Rosamund Pike."],
      ["The Girl with the Dragon Tattoo", "Stieg Larsson", "Roman van Stieg Larsson, postuum uitgegeven in 2005.", "Het eerste deel van de Millennium-trilogie, rond journalist Mikael Blomkvist en hacker Lisbeth Salander.", "Larsson overleed in 2004, voordat de trilogie werd gepubliceerd."],
      ["The Da Vinci Code", "Dan Brown", "Roman van Dan Brown uit 2003.", "Volgt symboloog Robert Langdon op zoek naar een verborgen geheim rond de Heilige Graal.", "Een van de bestverkochte romans ooit, met meer dan tachtig miljoen verkochte exemplaren."],
      ["And Then There Were None", "Agatha Christie", "Roman van Agatha Christie uit 1939.", "Tien vreemden worden op een geïsoleerd eiland een voor een vermoord.", "Met naar schatting meer dan honderd miljoen verkochte exemplaren een van de bestverkochte boeken ooit."],
      ["The Talented Mr. Ripley", "Patricia Highsmith", "Roman van Patricia Highsmith uit 1955.", "Introduceert de charmante oplichter en moordenaar Tom Ripley.", "Kreeg meerdere vervolgdelen en verschillende verfilmingen."],
      ["Rebecca", "Daphne du Maurier", "Roman van Daphne du Maurier uit 1938.", "Vertelt over een jonge vrouw die leeft in de schaduw van de overleden eerste vrouw van haar echtgenoot.", "Werd in 1940 verfilmd door Alfred Hitchcock, zijn enige film die een Oscar voor beste film won."],
      ["American Psycho", "Bret Easton Ellis", "Roman van Bret Easton Ellis uit 1991.", "Volgt de Wall Street-bankier Patrick Bateman, wiens leven een dubbelleven als moordenaar verhult.", "Zorgde bij verschijning voor grote controverse vanwege de expliciete gewelddadigheid."],
      ["The Bourne Identity", "Robert Ludlum", "Roman van Robert Ludlum uit 1980.", "Gaat over een man die zonder geheugen ontdekt dat hij een getrainde huurmoordenaar is.", "Vormde de basis voor de latere Bourne-filmreeks met Matt Damon."],
      ["Misery", "Stephen King", "Roman van Stephen King uit 1987.", "Vertelt over een schrijver die na een ongeluk gevangen wordt gehouden door zijn geobsedeerde fan Annie Wilkes.", "De verfilming uit 1990 leverde Kathy Bates een Oscar op."],
    ],
  },
  {
    titel: "Top 10 Beste Nederlandse Thrillers",
    items: [
      ["Het Gouden Ei", "Tim Krabbé", "Thriller uit 1984.", "Draait om een man die jarenlang blijft zoeken naar zijn spoorloos verdwenen vriendin.", "Verfilmd als Spoorloos in 1988 en als Amerikaanse remake The Vanishing in 1993."],
      ["De Eetclub", "Saskia Noort", "Thriller van Saskia Noort uit 2004.", "Speelt zich af onder welgestelde gezinnen in een fictief dorp, waar een etentje uitmondt in een web van geheimen.", "Behoort tot de bestverkochte Nederlandse thrillers van de jaren 2000."],
      ["Cel", "Charles den Tex", "Thriller van Charles den Tex.", "Bekroond met de Gouden Strop voor beste Nederlandstalige thriller.", "Den Tex schrijft daarnaast ook literaire romans onder eigen naam."],
      ["Blauw Water", "Simone van der Vlugt", "Thriller van Simone van der Vlugt.", "Van der Vlugt behoort tot de bekendste en meest gelezen Nederlandse thrillerauteurs.", "Ze schreef zowel losse thrillers als de Schaduwzuster-reeks."],
      ["Baantjer", "A.C. Baantjer", "Detectiveserie over rechercheur De Cock van bureau Warmoesstraat in Amsterdam.", "Baantjer werkte zelf jarenlang als rechercheur bij de Amsterdamse politie.", "Sinds 1995 verwerkt tot een langlopende tv-serie op RTL4."],
      ["Vreemde Streken", "René Appel", "Thriller van René Appel.", "Appel geldt als een van de bekendste Nederlandse misdaadauteurs sinds de jaren tachtig.", "Hij was jarenlang ook actief als literatuurcriticus."],
      ["IJskoud", "Esther Verhoef", "Thriller van Esther Verhoef.", "Verhoef behoort tot de bestverkochte Nederlandse thrillerschrijvers van de afgelopen decennia.", "Ze schrijft ook literaire romans, deels onder de naam Esther Verhoef-Verhaar."],
      ["Gebroken", "Loes den Hollander", "Thriller van Loes den Hollander.", "Den Hollander publiceerde meerdere thrillers die goed scoorden op de bestsellerlijsten.", "Ze overleed in 2019."],
      ["Vakantiehuis", "Suzanne Vermeer", "Thriller van Suzanne Vermeer.", "Vermeer is bekend om thrillers die zich vaak afspelen op populaire vakantiebestemmingen.", "Haar boeken zijn geliefd als vakantielectuur."],
      ["De Zesde Mei", "Simone van der Vlugt", "Thriller van Simone van der Vlugt.", "Geïnspireerd op de moord op politicus Pim Fortuyn in 2002.", "Behandelt de nasleep van een politieke moord in Nederland."],
    ],
  },
];

async function main() {
  const { data: lijstjes } = await supabase.from("lijstjes").select("id, titel");
  const lijstjeMap = Object.fromEntries((lijstjes ?? []).map((l) => [l.titel, l.id]));

  let totaal = 0;
  let gelukt = 0;

  for (const lijst of LIJSTJES) {
    const lijstjeId = lijstjeMap[lijst.titel];
    if (!lijstjeId) {
      console.error(`✗ Lijstje niet gevonden: ${lijst.titel}`);
      continue;
    }
    console.log(`\n→ ${lijst.titel}`);

    const { data: items } = await supabase
      .from("items")
      .select("id, naam")
      .eq("lijstje_id", lijstjeId);
    const itemMap = Object.fromEntries((items ?? []).map((i) => [i.naam, i.id]));

    for (const [huidigeNaam, auteur, feit1, feit2, feit3] of lijst.items) {
      totaal++;
      const itemId = itemMap[huidigeNaam];
      if (!itemId) {
        console.error(`  ✗ Item niet gevonden: ${huidigeNaam}`);
        continue;
      }
      const nieuweNaam = `${huidigeNaam} - ${auteur}`;
      const omschrijving = `${feit1} ${feit2} ${feit3}`;

      const { error } = await supabase
        .from("items")
        .update({ naam: nieuweNaam, omschrijving })
        .eq("id", itemId);

      if (error) {
        console.error(`  ✗ Update mislukt voor ${huidigeNaam}: ${error.message}`);
        continue;
      }
      gelukt++;
      console.log(`  ✓ ${nieuweNaam}`);
    }
  }

  console.log(`\nKlaar. ${gelukt}/${totaal} items bijgewerkt.`);
}

main();
