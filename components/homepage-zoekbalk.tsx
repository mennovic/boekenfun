"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Search } from "lucide-react";

export function HomepageZoekbalk() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = inputRef.current?.value.trim();
    if (q) router.push(`/zoeken?q=${encodeURIComponent(q)}`);
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-xl relative">
      <Search
        size={18}
        className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
        style={{ color: "#94a3b8" }}
      />
      <input
        ref={inputRef}
        type="search"
        placeholder="Zoek een lijstje, categorie of gebruiker…"
        className="hero-input w-full rounded-xl pl-12 pr-4 py-3.5 text-base outline-none border-0"
        style={{
          background: "rgba(255,255,255,0.12)",
          color: "#ffffff",
          caretColor: "#f97316",
        }}
        onFocus={e => (e.currentTarget.style.background = "rgba(255,255,255,0.18)")}
        onBlur={e => (e.currentTarget.style.background = "rgba(255,255,255,0.12)")}
      />
    </form>
  );
}
