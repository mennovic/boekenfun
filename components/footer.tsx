import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-border mt-auto">
      <div className="max-w-5xl mx-auto px-5 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>
          © {new Date().getFullYear()} Boekenfun ·{" "}
          <a
            href="https://groei.media"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground transition-colors underline underline-offset-2"
          >
            groei.media
          </a>
        </span>
        <nav className="flex items-center gap-4 flex-wrap justify-center">
          <Link href="/over-ons" className="hover:text-foreground transition-colors">Over ons</Link>
          <Link href="/contact" className="hover:text-foreground transition-colors">Contact</Link>
          <Link href="/cookies" className="hover:text-foreground transition-colors">Cookies</Link>
          <Link href="/privacy" className="hover:text-foreground transition-colors">Privacybeleid</Link>
        </nav>
      </div>
    </footer>
  );
}
