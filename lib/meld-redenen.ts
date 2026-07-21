export const REDENEN = [
  "Ongepaste of aanstootgevende inhoud",
  "Haatdragende of discriminerende inhoud",
  "Spam of misleidende informatie",
  "Persoonlijke gegevens van anderen",
  "Auteursrechtschending",
  "Anders",
] as const;

export type Reden = (typeof REDENEN)[number];
