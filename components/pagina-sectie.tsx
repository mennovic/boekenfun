export function Sectie({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{titel}</h2>
      <div className="text-sm text-foreground/80 leading-relaxed flex flex-col gap-2">
        {children}
      </div>
    </section>
  );
}
