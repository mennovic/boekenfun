export const dynamic = "force-dynamic";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Nav } from "@/components/nav";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { NieuwLijstjeFormulier } from "@/components/nieuw-lijstje-formulier";
import { Suspense } from "react";

export const metadata = { title: "Nieuw lijstje — Boekenfun" };

async function NieuwLijstjeInhoud() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  if (!authData?.claims) redirect("/auth/login");

  const { data: profiel } = await supabase
    .from("gebruikers")
    .select("id")
    .eq("id", authData.claims.sub)
    .maybeSingle();

  if (!profiel) redirect("/profiel/instellen");

  const { data: categorieen } = await supabase
    .from("categorieen")
    .select("id, naam")
    .order("naam");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nieuw lijstje maken</CardTitle>
        <CardDescription>
          Geef je lijstje een titel en voeg daarna items toe.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <NieuwLijstjeFormulier categorieen={categorieen} />
      </CardContent>
    </Card>
  );
}

export default function NieuwLijstjePage() {
  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <div className="max-w-xl mx-auto w-full px-5 py-12">
        <Suspense>
          <NieuwLijstjeInhoud />
        </Suspense>
      </div>
    </main>
  );
}

