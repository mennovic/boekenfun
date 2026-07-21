# Boekenfun

Community top 10-lijstjes over boeken — maak een lijstje, stem op items, en koop het boek direct
via de bol.com-widget. Next.js 15 (App Router) + Supabase, gebouwd op dezelfde basis als
[top10lijstjes.nl](https://top10lijstjes.nl) en [muziektop10.nl](https://muziektop10.nl).

## Setup

### 1. Supabase-project

Je hebt twee opties:

- **Eigen Supabase-project** (simpelst): maak een nieuw project op [supabase.com](https://supabase.com/dashboard),
  en laat `NEXT_PUBLIC_SUPABASE_SCHEMA` in `.env.local` op `public` staan (of leeg).
- **Bestaand project hergebruiken** (bijv. hetzelfde project als top10lijstjes/muziektop10): zet
  `NEXT_PUBLIC_SUPABASE_SCHEMA=boeken`. Boekenfun krijgt dan zijn eigen schema binnen dat project,
  zodat de tabellen niet botsen met je andere sites. `auth.users` (accounts) blijft wel gedeeld
  over alle sites in dat project.

Plak vervolgens de inhoud van [`supabase/database.sql`](supabase/database.sql) in de Supabase
SQL Editor en klik Run. Gebruik je een eigen schema (`boeken`)? Ga daarna naar
**Project instellingen → Data API → Exposed schemas** en voeg `boeken` toe aan de lijst.

Maak jezelf beheerder door, na het inloggen/registreren op de site, jouw user-id (te vinden onder
**Authentication → Users**) toe te voegen:

```sql
insert into boeken.admins (gebruiker_id) values ('jouw-user-uuid-hier');
```

### 2. Environment variables

Kopieer `.env.example` naar `.env.local` en vul in:

| Variabele | Waar je 'm vindt |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project instellingen → API |
| `NEXT_PUBLIC_SUPABASE_SCHEMA` | `boeken` bij een gedeeld project, anders leeg/`public` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | [Cloudflare Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile) — nieuwe widget aanmaken voor `boekenfun.nl` |
| `RATE_LIMIT_ZOUT` | Zelf verzinnen, een willekeurige geheime string |
| `GEMINI_API_KEY` | [aistudio.google.com](https://aistudio.google.com) (gratis tier volstaat) |
| `NEXT_PUBLIC_BOL_SITE_ID` / `BOL_CLIENT_ID` / `BOL_CLIENT_SECRET` | [bol.com Partner Program](https://partnerprogramma.bol.com) → Mijn API's / widget-generator |

Gebruik je al een bol.com-partneraccount voor top10lijstjes? Dezelfde `BOL_CLIENT_ID`/`BOL_CLIENT_SECRET`
werken meestal ook voor Boekenfun (het is je partner-account, niet site-gebonden) — de `NEXT_PUBLIC_BOL_SITE_ID`
kun je opnieuw genereren specifiek voor boekenfun.nl via de widget-generator, voor correcte tracking.
Turnstile-keys zijn wel per domein en moet je apart aanmaken.

### 3. Lokaal draaien

```bash
npm install
npm run dev
```

De site draait dan op [localhost:3000](http://localhost:3000).

### 4. Boekencategorieën aanpassen

De genres in `supabase/database.sql` (Fictie, Thrillers & Spanning, Fantasy & Sci-fi, ...) zijn een
startpunt — categorieën zitten in de `categorieen`-tabel, dus je kunt ze aanpassen via de Supabase
tabel-editor of het `/beheer`-scherm op de site zelf.

## Wat is meegenomen

- **bol.com-widget** (`lib/bol.ts`, `components/bol-widget.tsx`) — elk item krijgt automatisch een
  bol.com-koppeling op basis van de titel; de beheerder kan dit handmatig overschrijven.
- **Stemmen zonder account** — bezoekers kunnen direct stemmen (anonieme Supabase-sessie); een
  lijstje maken of reageren vraagt wel een bevestigd account, tegen misbruik.
- **AI-suggesties** (Gemini) — bij het toevoegen van items krijgt de maker suggesties en
  auto-gegenereerde, feitelijke omschrijvingen.
- **Moderatie** — meldknop op items/reacties, `/beheer`-scherm voor de beheerder, verboden-woorden-filter.
- Statische pagina's: Over ons, Contact, Cookies, Privacybeleid — pas de teksten in `app/over-ons`,
  `app/cookies` en `app/privacy` aan waar nodig (bijv. het e-maildomein/de datum).

## Deployment

Bedoeld voor Vercel: koppel de repo, zet dezelfde environment variables als in `.env.local`, en wijs
`boekenfun.nl` toe als domein. Vergeet niet `NEXT_PUBLIC_SITE_URL` op de production-URL te zetten
(gebruikt in `app/sitemap.ts` en `app/robots.ts`).
