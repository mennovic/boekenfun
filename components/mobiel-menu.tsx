"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Zoekbalk } from "@/components/zoekbalk";

type Categorie = { naam: string; slug: string };

export function MobielMenu({ categorieen }: { categorieen: Categorie[] }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center justify-center w-9 h-9 -ml-1.5 text-foreground"
        aria-label={open ? "Menu sluiten" : "Menu openen"}
        aria-expanded={open}
      >
        {open ? <X size={22} /> : <Menu size={22} />}
      </button>

      {open && (
        <div className="fixed inset-x-0 top-16 bottom-0 z-40 bg-background border-t border-border overflow-y-auto">
          <nav className="flex flex-col p-4 gap-0.5">
            <div className="pb-4">
              <Suspense>
                <Zoekbalk className="pl-8 w-full h-9 text-sm" />
              </Suspense>
            </div>
            <Link
              href="/lijstjes"
              onClick={() => setOpen(false)}
              className="px-3 py-3 text-sm font-medium border-b border-border"
            >
              Alle lijstjes
            </Link>
            <Link
              href="/ranking"
              onClick={() => setOpen(false)}
              className="px-3 py-3 text-sm font-medium border-b border-border"
            >
              Ranking
            </Link>
            <Link
              href="/lijstjes/nieuw"
              onClick={() => setOpen(false)}
              className="px-3 py-3 text-sm font-semibold text-primary border-b border-border"
            >
              + Nieuw lijstje
            </Link>

            <p className="px-3 pt-5 pb-1 text-xs font-mono uppercase tracking-wide text-muted-foreground">
              Categorieën
            </p>
            {categorieen.map((c) => (
              <Link
                key={c.slug}
                href={`/categorie/${c.slug}`}
                onClick={() => setOpen(false)}
                className="px-3 py-2.5 text-sm border-b border-border"
              >
                {c.naam}
              </Link>
            ))}
            <Link
              href="/categorieen"
              onClick={() => setOpen(false)}
              className="px-3 py-2.5 text-sm text-muted-foreground"
            >
              Alle categorieën →
            </Link>
          </nav>
        </div>
      )}
    </div>
  );
}
