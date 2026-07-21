import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { LogoutButton } from "./logout-button";

export async function AuthButton() {
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  let gebruikersnaam: string | null = null;
  if (user) {
    const { data: profiel } = await supabase
      .from("gebruikers")
      .select("gebruikersnaam")
      .eq("id", user.sub)
      .maybeSingle();
    gebruikersnaam = profiel?.gebruikersnaam ?? null;
  }

  return user ? (
    <div className="flex items-center gap-2 sm:gap-4 min-w-0">
      <Link
        href={gebruikersnaam ? `/profiel/${gebruikersnaam}` : "/profiel/instellen"}
        className="text-sm font-medium nav-link truncate max-w-[6rem] sm:max-w-none"
      >
        {gebruikersnaam ?? user.email}
      </Link>
      <LogoutButton />
    </div>
  ) : (
    <div className="flex gap-1.5 sm:gap-2 shrink-0">
      <Link
        href="/auth/login"
        className="text-xs sm:text-sm px-2 sm:px-3 py-1.5 border border-border text-muted-foreground hover:text-foreground hover:border-primary transition-colors whitespace-nowrap"
      >
        Inloggen
      </Link>
      <Link
        href="/auth/sign-up"
        className="nav-cta text-xs sm:text-sm px-2 sm:px-3 py-1.5 font-semibold whitespace-nowrap"
      >
        Registreren
      </Link>
    </div>
  );
}
