import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { Sectie } from "@/components/pagina-sectie";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Cookies — Boekenfun",
  description: "Welke cookies Boekenfun gebruikt en waarom.",
};

export default function CookiesPage() {
  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <div className="max-w-2xl mx-auto w-full px-5 py-12 flex flex-col gap-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Cookies</h1>
          <p className="mt-2 text-sm text-muted-foreground">Laatst bijgewerkt: 3 juli 2025</p>
        </div>

        <Sectie titel="Wat zijn cookies?">
          <p>
            Cookies zijn kleine tekstbestandjes die een website in je browser opslaat. Boekenfun
            gebruikt uitsluitend <strong>functionele cookies</strong> — cookies die nodig zijn om de
            site te laten werken. We gebruiken geen tracking- of advertentiecookies, en delen geen
            gegevens met adverteerders.
          </p>
        </Sectie>

        <Sectie titel="Welke cookies zetten we?">
          <div className="rounded-xl border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="text-left px-4 py-2 font-medium">Cookie</th>
                  <th className="text-left px-4 py-2 font-medium">Doel</th>
                  <th className="text-left px-4 py-2 font-medium">Duur</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border">
                  <td className="px-4 py-2 font-mono text-xs align-top">sb-*</td>
                  <td className="px-4 py-2 align-top">
                    Houdt bij of je bent ingelogd (Supabase Auth). Ook nodig om anoniem te
                    kunnen stemmen zonder account.
                  </td>
                  <td className="px-4 py-2 align-top">Sessie / max. 1 jaar</td>
                </tr>
                <tr>
                  <td className="px-4 py-2 font-mono text-xs align-top">cookie_consent</td>
                  <td className="px-4 py-2 align-top">Onthoudt dat je de cookiemelding hebt gezien.</td>
                  <td className="px-4 py-2 align-top">1 jaar</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3">
            Omdat we uitsluitend functionele cookies plaatsen, zijn we wettelijk niet verplicht om
            vooraf toestemming te vragen — we informeren je er via de cookiemelding wel over.
          </p>
        </Sectie>

        <Sectie titel="Cookies beheren of verwijderen">
          <p>
            Je kunt cookies altijd zelf verwijderen of blokkeren via de instellingen van je browser.
            Let op: als je de <code className="font-mono text-xs bg-muted/60 px-1 py-0.5 rounded">sb-*</code>-cookie
            verwijdert, word je uitgelogd (of verlies je je anonieme sessie, en daarmee eventueel de
            koppeling met stemmen die je hebt uitgebracht).
          </p>
        </Sectie>

        <Sectie titel="Meer weten?">
          <p>
            Dit cookiebeleid is onderdeel van ons bredere{" "}
            <Link href="/privacy" className="text-primary underline underline-offset-4">privacybeleid</Link>.
            Vragen? Neem contact op via de{" "}
            <Link href="/contact" className="text-primary underline underline-offset-4">contactpagina</Link>.
          </p>
        </Sectie>
      </div>

      <Footer />
    </main>
  );
}
