-- ============================================================
-- BOEKENFUN — DATABASE INRICHTING
-- Dit kan in een EIGEN schema ("boeken") draaien binnen een Supabase-
-- project dat je eventueel deelt met je andere sites (top10lijstjes,
-- muziektop10). Zo botsen de tabellen niet met elkaar, ook al zit
-- alles in hetzelfde project. auth.users blijft wel projectbreed
-- gedeeld — een account (e-mail/wachtwoord) werkt dus op al je sites,
-- maar profiel/lijstjes per site blijven volledig gescheiden.
--
-- Stappen:
-- 1. Plak dit hele bestand in de Supabase SQL Editor en klik Run.
-- 2. Ga naar Project instellingen → Data API → "Exposed schemas" en
--    voeg "boeken" toe aan de lijst (naast "public"), anders kan de
--    site niet bij de tabellen.
-- 3. Zet NEXT_PUBLIC_SUPABASE_SCHEMA=boeken in je .env.local (zie
--    .env.example). Gebruik je een gloednieuw, leeg Supabase-project
--    enkel voor boekenfun? Dan mag dit ook op "public" blijven staan
--    — vervang dan overal hieronder "boeken." door "public.".
-- ============================================================

create schema if not exists boeken;


-- ============================================================
-- HULPFUNCTIE: controleer of de ingelogde gebruiker een
-- bevestigd e-mailadres heeft. Wordt gebruikt in de RLS-regels.
-- ============================================================
create or replace function boeken.email_bevestigd()
returns boolean
language sql
security definer
stable
set search_path = boeken, pg_temp
as $$
  select coalesce(
    (select email_confirmed_at is not null
     from auth.users
     where id = auth.uid()),
    false
  );
$$;


-- ============================================================
-- HULPFUNCTIE: is de ingelogde gebruiker een anonieme sessie
-- (supabase.auth.signInAnonymously())? Gebruikt om stemmen zonder
-- account toe te staan, terwijl lijstjes/reacties een echt
-- bevestigd account blijven vereisen.
-- ============================================================
create or replace function boeken.is_anonieme_sessie()
returns boolean
language sql
security definer
stable
set search_path = boeken, pg_temp
as $$
  select coalesce(
    (select is_anonymous from auth.users where id = auth.uid()),
    false
  );
$$;


-- ============================================================
-- TABEL: gebruikers
-- ============================================================
create table boeken.gebruikers (
  id               uuid primary key references auth.users(id) on delete cascade,
  gebruikersnaam   text not null unique
    check (char_length(gebruikersnaam) between 3 and 30),
  aangemaakt_op    timestamptz not null default now(),
  punten           bigint not null default 0,
  geblokkeerd      boolean not null default false
);


-- ============================================================
-- TABEL: categorieen
-- ============================================================
create table boeken.categorieen (
  id    serial primary key,
  naam  text not null unique,
  slug  text not null unique
);


-- ============================================================
-- TABEL: lijstjes
-- ============================================================
create table boeken.lijstjes (
  id            bigserial primary key,
  titel         text not null check (char_length(titel) between 3 and 200),
  omschrijving  text,
  categorie_id  int references boeken.categorieen(id) on delete set null,
  categorie_slug text,
  maker_id      uuid references boeken.gebruikers(id) on delete set null,
  aangemaakt_op timestamptz not null default now(),
  bijgewerkt_op timestamptz not null default now(),
  slug          text unique not null default '',
  weergaven     bigint not null default 0,
  afbeelding_url text,
  afbeelding_credit text,
  verborgen     boolean not null default false
);

create index lijstjes_slug_idx on boeken.lijstjes (slug);
create index lijstjes_weergaven_idx on boeken.lijstjes (weergaven desc);


-- ============================================================
-- TABEL: items
-- bol_product_id koppelt een item aan een boek op bol.com, voor de
-- affiliate-widget (zie lib/bol.ts en components/bol-widget.tsx).
-- ============================================================
create table boeken.items (
  id            bigserial primary key,
  lijstje_id    bigint not null references boeken.lijstjes(id) on delete cascade,
  naam          text not null check (char_length(naam) between 1 and 200),
  omschrijving  text,
  bol_product_id text,
  aangemaakt_op timestamptz not null default now(),
  verborgen     boolean not null default false
);


-- ============================================================
-- TABEL: stemmen
-- ============================================================
create table boeken.stemmen (
  id            bigserial primary key,
  item_id       bigint not null references boeken.items(id) on delete cascade,
  gebruiker_id  uuid not null references boeken.gebruikers(id) on delete cascade,
  richting      smallint not null check (richting in (1, -1)),
  gestemd_op    timestamptz not null default now(),
  unique (item_id, gebruiker_id)
);


-- ============================================================
-- TABEL: reacties
-- ============================================================
create table boeken.reacties (
  id            bigserial primary key,
  lijstje_id    bigint references boeken.lijstjes(id) on delete cascade,
  item_id       bigint references boeken.items(id) on delete cascade,
  gebruiker_id  uuid references boeken.gebruikers(id) on delete set null,
  inhoud        text not null check (char_length(inhoud) between 1 and 2000),
  aangemaakt_op timestamptz not null default now(),
  bijgewerkt_op timestamptz not null default now(),
  verborgen     boolean not null default false
);


-- ============================================================
-- TABEL: admins
-- Voeg je eigen user-id toe via de uitleg onderaan dit bestand.
-- ============================================================
create table boeken.admins (
  gebruiker_id uuid primary key references auth.users(id) on delete cascade
);


-- ============================================================
-- TABEL: meldingen
-- ============================================================
create table boeken.meldingen (
  id            bigserial primary key,
  type          text not null check (type in ('lijstje', 'item', 'reactie')),
  object_id     bigint not null,
  melder_id     uuid references auth.users(id) on delete set null,
  reden         text not null,
  toelichting   text,
  aangemaakt_op timestamptz not null default now(),
  afgehandeld   boolean not null default false
);


-- ============================================================
-- TABEL: contactberichten
-- Berichten via het contactformulier. Alleen zichtbaar voor de
-- beheerder (via /beheer) — er wordt geen e-mail verstuurd, dus het
-- contactadres van de site staat nergens in de broncode.
-- ============================================================
create table boeken.contactberichten (
  id            bigserial primary key,
  naam          text,
  email         text not null,
  bericht       text not null check (char_length(bericht) between 1 and 3000),
  aangemaakt_op timestamptz not null default now(),
  afgehandeld   boolean not null default false
);


-- ============================================================
-- TABEL: rate_acties
-- Sla acties op als tijdstempel. Directe toegang via de API is
-- geblokkeerd; alles gaat via de SECURITY DEFINER functies hieronder.
-- ============================================================
create table boeken.rate_acties (
  id          bigserial primary key,
  sleutel     text not null,   -- "user:<id>" of "ip:<hash>"
  actie       text not null,   -- "stem", "lijstje", "registreer"
  gedaan_op   timestamptz not null default now()
);

create index rate_acties_sleutel_idx on boeken.rate_acties (sleutel, actie, gedaan_op);


-- ============================================================
-- HULPFUNCTIES
-- ============================================================
create or replace function boeken.is_admin()
returns boolean
language sql
security definer
stable
set search_path = boeken, pg_temp
as $$
  select exists (
    select 1 from boeken.admins where gebruiker_id = auth.uid()
  );
$$;

create or replace function boeken.verhoog_weergaven(p_lijstje_id bigint)
returns void
language sql
security definer
set search_path = boeken, pg_temp
as $$
  update boeken.lijstjes set weergaven = weergaven + 1 where id = p_lijstje_id;
$$;

create or replace function boeken.verhoog_punten(p_gebruiker_id uuid, p_aantal int)
returns void
language sql
security definer
set search_path = boeken, pg_temp
as $$
  update boeken.gebruikers set punten = punten + p_aantal where id = p_gebruiker_id;
$$;

create or replace function boeken.rate_limit_check(
  p_sleutel          text,
  p_actie            text,
  p_max_acties       int,
  p_venster_seconden int
)
returns boolean
language plpgsql
security definer
set search_path = boeken, pg_temp
as $$
declare
  v_aantal int;
begin
  select count(*) into v_aantal
  from boeken.rate_acties
  where sleutel    = p_sleutel
    and actie      = p_actie
    and gedaan_op  > now() - (p_venster_seconden || ' seconds')::interval;

  return v_aantal < p_max_acties;
end;
$$;

create or replace function boeken.rate_limit_record(
  p_sleutel text,
  p_actie   text
)
returns void
language plpgsql
security definer
set search_path = boeken, pg_temp
as $$
begin
  insert into boeken.rate_acties (sleutel, actie) values (p_sleutel, p_actie);

  -- Verwijder alles ouder dan 24 uur om de tabel klein te houden
  delete from boeken.rate_acties where gedaan_op < now() - interval '24 hours';
end;
$$;


-- ============================================================
-- TOEGANGSRECHTEN
-- Een nieuw schema krijgt niet automatisch de rechten die "public"
-- van nature heeft — dat moet je hier expliciet regelen. Zonder dit
-- geeft de API "permission denied for schema boeken", ook al zijn
-- de RLS-policies verderop hieronder correct.
-- ============================================================
grant usage on schema boeken to anon, authenticated, service_role;
grant all on all tables in schema boeken to anon, authenticated, service_role;
grant all on all sequences in schema boeken to anon, authenticated, service_role;
grant execute on all functions in schema boeken to anon, authenticated, service_role;
alter default privileges in schema boeken grant all on tables to anon, authenticated, service_role;
alter default privileges in schema boeken grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema boeken grant execute on functions to anon, authenticated, service_role;

-- admins en rate_acties blijven, ook na de brede grant hierboven, enkel
-- bereikbaar via de SECURITY DEFINER-functies (RLS alleen is niet genoeg
-- omdat anon/authenticated anders nog altijd tegen de tabel zelf aan kunnen).
revoke all on boeken.admins from anon, authenticated;
revoke all on boeken.rate_acties from anon, authenticated;


-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table boeken.gebruikers  enable row level security;
alter table boeken.categorieen enable row level security;
alter table boeken.lijstjes    enable row level security;
alter table boeken.items       enable row level security;
alter table boeken.stemmen     enable row level security;
alter table boeken.reacties    enable row level security;
alter table boeken.admins      enable row level security;
alter table boeken.meldingen   enable row level security;
alter table boeken.contactberichten enable row level security;

-- gebruikers
create policy "gebruikers: iedereen mag lezen"
  on boeken.gebruikers for select
  using (true);

create policy "gebruikers: eigen profiel aanmaken"
  on boeken.gebruikers for insert
  with check (id = auth.uid());

create policy "gebruikers: eigen profiel bijwerken"
  on boeken.gebruikers for update
  using (id = auth.uid());

create policy "admin: gebruikers beheren"
  on boeken.gebruikers for update
  using (boeken.is_admin());

-- categorieen
create policy "categorieen: iedereen mag lezen"
  on boeken.categorieen for select
  using (true);

-- lijstjes
create policy "lijstjes: iedereen mag lezen"
  on boeken.lijstjes for select
  using (not verborgen or boeken.is_admin());

create policy "lijstjes: aanmaken met bevestigd account"
  on boeken.lijstjes for insert
  with check (
    auth.uid() is not null
    and boeken.email_bevestigd()
    and maker_id = auth.uid()
  );

create policy "lijstjes: maker mag bijwerken"
  on boeken.lijstjes for update
  using (maker_id = auth.uid());

create policy "lijstjes: maker mag verwijderen"
  on boeken.lijstjes for delete
  using (maker_id = auth.uid());

create policy "admin: lijstjes beheren"
  on boeken.lijstjes for all
  using (boeken.is_admin())
  with check (boeken.is_admin());

-- items
create policy "items: iedereen mag lezen"
  on boeken.items for select
  using (not verborgen or boeken.is_admin());

create policy "items: maker van lijstje mag toevoegen"
  on boeken.items for insert
  with check (
    auth.uid() is not null
    and boeken.email_bevestigd()
    and exists (
      select 1 from boeken.lijstjes
      where id = lijstje_id and maker_id = auth.uid()
    )
  );

create policy "items: maker van lijstje mag bijwerken"
  on boeken.items for update
  using (
    exists (
      select 1 from boeken.lijstjes
      where id = lijstje_id and maker_id = auth.uid()
    )
  );

create policy "items: maker van lijstje mag verwijderen"
  on boeken.items for delete
  using (
    exists (
      select 1 from boeken.lijstjes
      where id = lijstje_id and maker_id = auth.uid()
    )
  );

create policy "admin: items beheren"
  on boeken.items for all
  using (boeken.is_admin())
  with check (boeken.is_admin());

-- stemmen
create policy "stemmen: iedereen mag lezen"
  on boeken.stemmen for select
  using (true);

create policy "stemmen: stemmen met account (ook anoniem)"
  on boeken.stemmen for insert
  with check (
    auth.uid() is not null
    and (boeken.email_bevestigd() or boeken.is_anonieme_sessie())
    and gebruiker_id = auth.uid()
  );

create policy "stemmen: eigen stem wijzigen"
  on boeken.stemmen for update
  using (gebruiker_id = auth.uid());

create policy "stemmen: eigen stem verwijderen"
  on boeken.stemmen for delete
  using (gebruiker_id = auth.uid());

-- reacties
create policy "reacties: iedereen mag lezen"
  on boeken.reacties for select
  using (not verborgen or boeken.is_admin());

create policy "reacties: plaatsen met bevestigd account"
  on boeken.reacties for insert
  with check (
    auth.uid() is not null
    and boeken.email_bevestigd()
    and gebruiker_id = auth.uid()
  );

create policy "reacties: eigen reactie bijwerken"
  on boeken.reacties for update
  using (gebruiker_id = auth.uid());

create policy "reacties: eigen reactie verwijderen"
  on boeken.reacties for delete
  using (gebruiker_id = auth.uid());

create policy "admin: reacties beheren"
  on boeken.reacties for all
  using (boeken.is_admin())
  with check (boeken.is_admin());

-- meldingen
create policy "meldingen: iedereen mag indienen"
  on boeken.meldingen for insert
  with check (true);

create policy "meldingen: alleen admin mag lezen"
  on boeken.meldingen for select
  using (boeken.is_admin());

create policy "meldingen: alleen admin mag bijwerken"
  on boeken.meldingen for update
  using (boeken.is_admin());

create policy "meldingen: alleen admin mag verwijderen"
  on boeken.meldingen for delete
  using (boeken.is_admin());

-- contactberichten
create policy "contactberichten: iedereen mag indienen"
  on boeken.contactberichten for insert
  with check (true);

create policy "contactberichten: alleen admin mag lezen"
  on boeken.contactberichten for select
  using (boeken.is_admin());

create policy "contactberichten: alleen admin mag bijwerken"
  on boeken.contactberichten for update
  using (boeken.is_admin());

create policy "contactberichten: alleen admin mag verwijderen"
  on boeken.contactberichten for delete
  using (boeken.is_admin());

-- admins tabel: geen policies — alleen bereikbaar via de is_admin() functie hierboven


-- ============================================================
-- STORAGE: boekenfun-afbeeldingen bucket (publiek leesbaar)
-- Eigen bucket + eigen policienamen, want storage.objects is
-- projectbreed gedeeld als je dit project met andere sites deelt.
-- ============================================================
insert into storage.buckets (id, name, public)
values ('boekenfun-afbeeldingen', 'boekenfun-afbeeldingen', true)
on conflict (id) do nothing;

create policy "boekenfun afbeeldingen: iedereen mag lezen"
  on storage.objects for select
  using (bucket_id = 'boekenfun-afbeeldingen');

create policy "boekenfun afbeeldingen: authenticated mag uploaden"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'boekenfun-afbeeldingen');

create policy "boekenfun afbeeldingen: authenticated mag updaten"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'boekenfun-afbeeldingen');


-- ============================================================
-- STARTDATA: boekengenres
-- ============================================================
insert into boeken.categorieen (naam, slug) values
  ('Fictie',                    'fictie'),
  ('Thrillers & Spanning',      'thrillers-spanning'),
  ('Fantasy & Sci-fi',          'fantasy-sci-fi'),
  ('Romans',                    'romans'),
  ('Kinderboeken',              'kinderboeken'),
  ('Young Adult',               'young-adult'),
  ('Non-fictie',                'non-fictie'),
  ('Biografieën',               'biografieen'),
  ('Kookboeken',                'kookboeken'),
  ('Zelfhulp & Psychologie',    'zelfhulp-psychologie'),
  ('Poëzie',                    'poezie'),
  ('Strips & Graphic Novels',   'strips-graphic-novels'),
  ('Studieboeken',              'studieboeken');


-- ============================================================
-- HOE JEZELF BEHEERDER MAKEN
-- Voer dit uit met jouw eigen user-id (te vinden onder
-- Authentication → Users in het Supabase-dashboard), nadat je hebt
-- ingelogd/geregistreerd op boekenfun:
--
--   insert into boeken.admins (gebruiker_id)
--   values ('jouw-user-uuid-hier');
--
-- ============================================================
