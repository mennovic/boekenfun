export const dynamic = "force-dynamic";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Nav } from "@/components/nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Suspense } from "react";

export const metadata = { title: "Gebruikersnaam instellen — Boekenfun" };

async function slaProfielOp(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  if (!authData?.claims) redirect("/auth/login");

  const gebruikersnaam = (formData.get("gebruikersnaam") as string).trim();

  const { error } = await supabase.from("gebruikers").upsert({
    id: authData.claims.sub,
    gebruikersnaam,
  });

  if (error) throw new Error(error.message);
  redirect("/lijstjes/nieuw");
}

async function ProfielFormulier() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  if (!authData?.claims) redirect("/auth/login");

  const { data: profiel } = await supabase
    .from("gebruikers")
    .select("id")
    .eq("id", authData.claims.sub)
    .maybeSingle();

  if (profiel) redirect("/lijstjes/nieuw");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Kies een gebruikersnaam</CardTitle>
        <CardDescription>
          Dit is de naam die andere bezoekers te zien krijgen. Je e-mailadres blijft altijd verborgen.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={slaProfielOp} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="gebruikersnaam">
              Gebruikersnaam <span className="text-red-500">*</span>
            </Label>
            <Input
              id="gebruikersnaam"
              name="gebruikersnaam"
              type="text"
              required
              minLength={3}
              maxLength={30}
              pattern="[a-zA-Z0-9_\-]+"
              placeholder="bijv. filmfan42"
            />
            <p className="text-xs text-muted-foreground">
              3–30 tekens, alleen letters, cijfers, - en _
            </p>
          </div>
          <Button type="submit" className="self-start">
            Opslaan en doorgaan
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function ProfielInstellenPage() {
  return (
    <main className="min-h-screen flex flex-col">
      <Nav />
      <div className="max-w-md mx-auto w-full px-5 py-12">
        <Suspense>
          <ProfielFormulier />
        </Suspense>
      </div>
    </main>
  );
}

