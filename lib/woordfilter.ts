// Lijst van woorden die nooit toegestaan zijn in titels en items.
// Matching gebeurt op hele woorden (woordgrenzen), niet als losse substring,
// om valse treffers te voorkomen (bijv. "Honolulu" of "behoeren").
const GEBLOKKEERD = [
  "kankermongool", "kankerjood", "kankerturk", "kankermarokkaan",
  "kankerneger", "kankerhoer", "tyfuslijer", "tering",
  "nigger", "faggot", "chink", "spic", "wetback",
  "kut", "lul", "hoer", "eikel", "klootzak", "godverdomme",
  "neukende", "neuken", "porno", "penis", "vagina",
];

function normaliseer(tekst: string): string {
  return tekst
    .toLowerCase()
    .replace(/[0-9]/g, (c) => ({ "0": "o", "1": "i", "3": "e", "4": "a", "5": "s" }[c] ?? c));
}

export function bevatVerbodenWoord(...velden: (string | null | undefined)[]): boolean {
  const gecombineerd = velden.filter(Boolean).join(" ");
  const genormaliseerd = normaliseer(gecombineerd);

  return GEBLOKKEERD.some((woord) => {
    const patroon = new RegExp(`\\b${woord}\\b`, "i");
    return patroon.test(genormaliseerd);
  });
}
