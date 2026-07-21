import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { Sectie } from "@/components/pagina-sectie";
import { ContactForm } from "@/components/contact-form";
import type { Metadata } from "next";
import { Flag } from "lucide-react";

export const metadata: Metadata = {
  title: "Contact — Boekenfun",
  description: "Vraag, opmerking of melding over Boekenfun? Zo bereik je ons.",
};

export default function ContactPage() {
  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <div className="max-w-2xl mx-auto w-full px-5 py-12 flex flex-col gap-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Contact</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Vraag, opmerking, samenwerking of iets anders — laat het ons weten.
          </p>
        </div>

        <Sectie titel="Ongepaste inhoud melden">
          <p className="flex items-start gap-2">
            <Flag size={16} className="mt-0.5 shrink-0 text-primary" />
            <span>
              Zie je een lijstje, item of reactie die niet door de beugel kan? Gebruik de
              vlagknop die bij elk item en elke reactie staat — dat gaat sneller dan dit formulier.
            </span>
          </p>
        </Sectie>

        <Sectie titel="Stuur een bericht">
          <ContactForm />
        </Sectie>
      </div>

      <Footer />
    </main>
  );
}
