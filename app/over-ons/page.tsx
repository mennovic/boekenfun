import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { Sectie } from "@/components/pagina-sectie";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Over ons — Boekenfun",
  description: "Wat Boekenfun is, en wie het maakt.",
};

export default function OverOnsPage() {
  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <div className="max-w-2xl mx-auto w-full px-5 py-12 flex flex-col gap-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Over ons</h1>
        </div>

        <Sectie titel="Wat is Boekenfun?">
          <p>
            Boekenfun is een verzamelplek voor top 10-lijstjes over boeken: de beste thrillers van
            het jaar, de mooiste romans ooit geschreven, de leukste kinderboeken voor groep 5.
            Iedereen kan een lijstje maken en iedereen kan erop stemmen. De volgorde ligt dus niet
            vast, want die verschuift zodra er gestemd wordt.
          </p>
        </Sectie>

        <Sectie titel="Wie maakt dit?">
          <p>
            Boekenfun is gemaakt door <strong>Menno Verheijen</strong>, ideeënverzinner en
            websitebouwer, en bedenker van{" "}
            <a
              href="https://alletop10lijstjes.nl"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4"
            >
              alletop10lijstjes.nl
            </a>
            , de grootste top 10-lijstjes-site van Nederland. Met Boekenfun wil hij hetzelfde idee
            (samen een lijstje maken en erover stemmen) toespitsen op boeken.
          </p>
          <p>
            Meer weten over zijn werk?{" "}
            <a
              href="https://groei.media"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4"
            >
              groei.media
            </a>
            .
          </p>
        </Sectie>

        <Sectie titel="Hoe we werken">
          <ul className="list-disc pl-5 flex flex-col gap-1">
            <li>Geen trackingcookies. Zie ons <Link href="/privacy" className="text-primary underline underline-offset-4">privacybeleid</Link>.</li>
            <li>Bij boeken tonen we een link naar bol.com. Koop je via die link, dan krijgen wij een kleine vergoeding — jij betaalt niet meer.</li>
            <li>Stemmen kan direct, zonder account aan te maken.</li>
            <li>Lijstjes maken en reageren vraagt wel een (gratis) account, zodat misbruik beperkt blijft.</li>
          </ul>
        </Sectie>

        <Sectie titel="Vragen of contact">
          <p>
            Loopt er iets niet lekker, of wil je iets kwijt? Kijk op onze{" "}
            <Link href="/contact" className="text-primary underline underline-offset-4">contactpagina</Link>.
          </p>
        </Sectie>
      </div>

      <Footer />
    </main>
  );
}
