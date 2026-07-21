"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

export function CookieBanner() {
  const [zichtbaar, setZichtbaar] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem("cookie_consent")) {
      setZichtbaar(true);
    }
  }, []);

  function accepteren() {
    localStorage.setItem("cookie_consent", "1");
    setZichtbaar(false);
  }

  if (!zichtbaar) return null;

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card/95 backdrop-blur-sm"
      role="dialog"
      aria-label="Cookiemelding"
    >
      <div className="max-w-5xl mx-auto px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center gap-3 justify-between">
        <p className="text-sm text-muted-foreground leading-relaxed">
          We gebruiken alleen functionele cookies om de site te laten werken (inlogstatus).
          Geen tracking, geen advertenties.{" "}
          <Link href="/privacy" className="underline underline-offset-4 hover:text-foreground transition-colors">
            Meer info
          </Link>
        </p>
        <button
          onClick={accepteren}
          className="shrink-0 px-4 py-2 rounded-md text-sm font-medium text-white transition-colors"
          style={{ background: "#f97316" }}
          onMouseEnter={e => (e.currentTarget.style.background = "#ea6c00")}
          onMouseLeave={e => (e.currentTarget.style.background = "#f97316")}
        >
          Begrepen
        </button>
      </div>
    </div>
  );
}
