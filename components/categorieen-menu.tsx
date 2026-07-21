"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

type Categorie = { naam: string; slug: string };

export function CategorieenMenu({ categorieen }: { categorieen: Categorie[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="nav-link text-sm shrink-0 flex items-center gap-1 outline-none">
        Categorieën
        <ChevronDown size={13} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center" className="min-w-[11rem]">
        {categorieen.map((c) => (
          <DropdownMenuItem key={c.slug} asChild>
            <Link href={`/categorie/${c.slug}`}>{c.naam}</Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/categorieen" className="font-medium">
            Alle categorieën
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
