import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { Sectie } from "@/components/pagina-sectie";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacybeleid — Boekenfun",
  description: "Hoe Boekenfun omgaat met jouw persoonsgegevens.",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <div className="max-w-2xl mx-auto w-full px-5 py-12 flex flex-col gap-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Privacybeleid</h1>
          <p className="mt-2 text-sm text-muted-foreground">Laatst bijgewerkt: 18 juli 2026</p>
        </div>

        <Sectie titel="1. Wie zijn wij?">
          <p>
            Boekenfun is een website waarop gebruikers top 10-lijstjes over boeken kunnen maken en
            erover stemmen. De site is bereikbaar via <strong>boekenfun.nl</strong>. Meer over wie
            we zijn lees je op de <Link href="/over-ons" className="text-primary underline underline-offset-4">Over ons</Link>-pagina.
          </p>
        </Sectie>

        <Sectie titel="2. Welke gegevens verzamelen we?">
          <p>We verzamelen alleen gegevens die noodzakelijk zijn voor de werking van de site:</p>
          <ul className="list-disc pl-5 mt-2 flex flex-col gap-1">
            <li><strong>E-mailadres</strong> — bij registratie, voor inloggen en accountherstel. Stem je zonder account, dan wordt er geen e-mailadres opgeslagen.</li>
            <li><strong>Gebruikersnaam</strong> — zichtbaar op de site bij jouw lijstjes en reacties.</li>
            <li><strong>Lijstjes, items, reacties en stemmen</strong> — de inhoud die je plaatst.</li>
            <li><strong>IP-adres</strong> — gehasht (niet leesbaar terug te herleiden) opgeslagen, om misbruik zoals meermaals stemmen te beperken.</li>
          </ul>
          <p className="mt-2">We verzamelen <strong>geen</strong> betalingsgegevens of locatiegegevens.</p>
        </Sectie>

        <Sectie titel="3. Waarvoor gebruiken we je gegevens?">
          <ul className="list-disc pl-5 flex flex-col gap-1">
            <li>Om je account aan te maken en te beheren.</li>
            <li>Om je lijstjes, stemmen en reacties op te slaan en weer te geven.</li>
            <li>Om je wachtwoord-herstel e-mails te sturen.</li>
            <li>Om misbruik en spam te voorkomen.</li>
          </ul>
          <p className="mt-2">
            We sturen <strong>geen</strong> marketingmails en delen je gegevens <strong>niet</strong> met derden
            voor commerciële doeleinden.
          </p>
        </Sectie>

        <Sectie titel="4. Cookies">
          <p>
            We gebruiken uitsluitend functionele cookies die noodzakelijk zijn voor de werking van
            de site — geen tracking, geen advertentiecookies. Het volledige overzicht staat op de{" "}
            <Link href="/cookies" className="text-primary underline underline-offset-4">Cookies</Link>-pagina.
          </p>
        </Sectie>

        <Sectie titel="5. Derden en hostingpartners">
          <ul className="list-disc pl-5 flex flex-col gap-1">
            <li><strong>Supabase</strong> — database en authenticatie (servers in de EU).</li>
            <li><strong>Vercel</strong> — hosting van de website.</li>
            <li><strong>bol.com</strong> — bij boeken tonen we een affiliate-link naar bol.com. Klik je erop, dan kan bol.com een cookie plaatsen om die verwijzing te herkennen.</li>
          </ul>
          <p className="mt-2">Deze partijen verwerken gegevens uitsluitend ten behoeve van de dienstverlening en niet voor eigen doeleinden.</p>
        </Sectie>

        <Sectie titel="6. Jouw rechten (AVG)">
          <p>Op grond van de Algemene Verordening Gegevensbescherming (AVG) heb je de volgende rechten:</p>
          <ul className="list-disc pl-5 mt-2 flex flex-col gap-1">
            <li><strong>Inzage</strong> — je kunt opvragen welke gegevens we van je hebben.</li>
            <li><strong>Correctie</strong> — je kunt onjuiste gegevens laten aanpassen.</li>
            <li><strong>Verwijdering</strong> — je kunt je account en bijbehorende gegevens laten verwijderen.</li>
            <li><strong>Bezwaar</strong> — je kunt bezwaar maken tegen de verwerking van je gegevens.</li>
          </ul>
          <p className="mt-2">
            Neem hiervoor contact op via de{" "}
            <Link href="/contact" className="text-primary underline underline-offset-4">Contact</Link>-pagina.
            We reageren binnen 30 dagen.
          </p>
        </Sectie>

        <Sectie titel="7. Bewaartermijnen">
          <p>
            We bewaren je gegevens zolang je een actief account hebt. Na verwijdering van je account
            worden je persoonsgegevens binnen 30 dagen gewist. Geplaatste lijstjes en reacties kunnen
            geanonimiseerd bewaard blijven.
          </p>
        </Sectie>

        <Sectie titel="8. Contact">
          <p>
            Vragen over dit privacybeleid of een verzoek om gegevensverwijdering? Gebruik de{" "}
            <Link href="/contact" className="text-primary underline underline-offset-4">contactpagina</Link>.
          </p>
        </Sectie>
      </div>

      <Footer />
    </main>
  );
}
