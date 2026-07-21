"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { useEffect, useState } from "react";
import { registreerGebruiker } from "@/app/auth/sign-up/actions";

export function SignUpForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [gebruikersnaam, setGebruikersnaam] = useState("");
  const [password, setPassword] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    // Maak de callback beschikbaar voor de Turnstile widget
    (window as any).__turnstileCallback = (token: string) => {
      setTurnstileToken(token);
    };
    (window as any).__turnstileExpired = () => {
      setTurnstileToken("");
    };
    return () => {
      delete (window as any).__turnstileCallback;
      delete (window as any).__turnstileExpired;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!turnstileToken && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
      setError("Voltooi de captchacontrole hieronder.");
      return;
    }

    setIsLoading(true);
    try {
      const resultaat = await registreerGebruiker(email, gebruikersnaam, password, turnstileToken);
      if (resultaat?.fout) setError(resultaat.fout);
      // Bij succes stuurt de server action door via redirect()
    } finally {
      setIsLoading(false);
    }
  };

  const heeftTurnstile = !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Account aanmaken</CardTitle>
          <CardDescription>
            Registreer met je e-mailadres en kies een wachtwoord
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <div className="flex flex-col gap-6">
              <div className="grid gap-2">
                <Label htmlFor="email">E-mailadres</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="jouw@email.nl"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="gebruikersnaam">Gebruikersnaam</Label>
                <Input
                  id="gebruikersnaam"
                  type="text"
                  placeholder="bijv. filmfan42"
                  required
                  minLength={3}
                  maxLength={30}
                  pattern="[a-zA-Z0-9_\-]+"
                  value={gebruikersnaam}
                  onChange={(e) => setGebruikersnaam(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  3–30 tekens, alleen letters, cijfers, - en _. Dit is wat andere bezoekers zien — je e-mailadres blijft verborgen.
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password">Wachtwoord</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Minimaal 6 tekens"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {/* Turnstile captcha widget */}
              {heeftTurnstile && (
                <div
                  className="cf-turnstile"
                  data-sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                  data-callback="__turnstileCallback"
                  data-expired-callback="__turnstileExpired"
                  data-language="nl"
                />
              )}

              {error && <p className="text-sm text-red-500">{error}</p>}

              <Button
                type="submit"
                className="w-full"
                disabled={isLoading || (heeftTurnstile && !turnstileToken)}
              >
                {isLoading ? "Account aanmaken…" : "Account aanmaken"}
              </Button>
            </div>
            <div className="mt-4 text-center text-sm">
              Al een account?{" "}
              <Link href="/auth/login" className="underline underline-offset-4">
                Inloggen
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
