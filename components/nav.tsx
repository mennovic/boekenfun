import Link from "next/link";
import { Suspense } from "react";
import { AuthButton } from "@/components/auth-button";
import { Zoekbalk } from "@/components/zoekbalk";
import { CategorieenMenu } from "@/components/categorieen-menu";
import { MobielMenu } from "@/components/mobiel-menu";
import { createClient } from "@/lib/supabase/server";

export async function Nav() {
  const supabase = await createClient();
  const { data: categorieen } = await supabase
    .from("categorieen")
    .select("naam, slug")
    .order("naam");

  return (
    <nav className="w-full flex justify-center bg-background border-b border-border sticky top-0 z-40">
      <div className="w-full max-w-5xl flex items-center px-4 sm:px-5 h-16 gap-3">
        <div className="flex items-center gap-1 shrink-0">
          <MobielMenu categorieen={categorieen ?? []} />
          <Link
            href="/"
            className="font-serif font-extrabold text-lg sm:text-xl tracking-wide shrink-0 text-foreground"
          >
            Boeken<span className="text-primary">fun</span>
          </Link>
        </div>

        <div className="hidden lg:flex items-center gap-5 flex-1 justify-center">
          <Link href="/lijstjes" className="nav-link text-sm shrink-0">
            Alle lijstjes
          </Link>
          <CategorieenMenu categorieen={categorieen ?? []} />
          <Link href="/ranking" className="nav-link text-sm shrink-0">
            Ranking
          </Link>
        </div>

        <div className="flex items-center gap-3 shrink-0 ml-auto lg:ml-0">
          <div className="hidden lg:block">
            <Suspense>
              <Zoekbalk />
            </Suspense>
          </div>
          <Link
            href="/lijstjes/nieuw"
            className="nav-cta hidden lg:inline-flex items-center text-sm font-semibold px-3 py-1.5"
          >
            + Nieuw lijstje
          </Link>
          <Suspense>
            <AuthButton />
          </Suspense>
        </div>
      </div>
    </nav>
  );
}
