const Z = 1.96; // 95% betrouwbaarheidsinterval

export function wilsonScore(omhoog: number, totaal: number): number {
  if (totaal === 0) return 0;
  const p = omhoog / totaal;
  const z2 = Z * Z;
  return (
    (p + z2 / (2 * totaal) - Z * Math.sqrt((p * (1 - p) + z2 / (4 * totaal)) / totaal)) /
    (1 + z2 / totaal)
  );
}
