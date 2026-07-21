export type AfbeeldingStijl = {
  id: string;
  naam: string;
  omschrijving: string;
  prompt: string;
};

export const AFBEELDING_STIJLEN: AfbeeldingStijl[] = [
  {
    id: "technicolor",
    naam: "Technicolor",
    omschrijving: "Fel, kleurrijk retro-poster",
    prompt:
      "technicolor style, vivid saturated colors, rich full-color background, bold cinematic lighting, dramatic color grading, retro poster illustration, dynamic composition, no white background, fully colored edge to edge, no text, no real people, no faces, high quality",
  },
  {
    id: "minimalistisch",
    naam: "Minimalistisch",
    omschrijving: "Strak, geometrisch, weinig kleuren",
    prompt:
      "minimalist flat design illustration, clean geometric shapes, limited color palette, bold simple forms, modern graphic design, negative space, no gradients, no text, no real people, no faces, high quality",
  },
  {
    id: "cartoon",
    naam: "Cartoon",
    omschrijving: "Speels en getekend",
    prompt:
      "cartoon illustration style, bold outlines, bright cheerful colors, playful characters and objects, comic book inspired, flat shading, fun and energetic, no text, no real people, no faces, high quality",
  },
  {
    id: "waterverf",
    naam: "Waterverf",
    omschrijving: "Zacht en artistiek",
    prompt:
      "watercolor painting style, soft washes of color, artistic brushstrokes, delicate textures, pastel tones with rich accents, dreamy atmosphere, hand-painted look, no text, no real people, no faces, high quality",
  },
  {
    id: "neon",
    naam: "Neon / Cyberpunk",
    omschrijving: "Donker met felgekleurde lichten",
    prompt:
      "cyberpunk neon aesthetic, dark background with glowing neon lights, purple and cyan and pink tones, futuristic urban atmosphere, synthwave style, dramatic lighting effects, no text, no real people, no faces, high quality",
  },
  {
    id: "vintage",
    naam: "Vintage",
    omschrijving: "Retro jaren 50-70 stijl",
    prompt:
      "vintage retro illustration, 1960s graphic design style, muted warm color palette, aged texture, old poster aesthetic, nostalgic feel, mid-century modern art, no text, no real people, no faces, high quality",
  },
  {
    id: "olieverf",
    naam: "Olieverfschilderij",
    omschrijving: "Klassiek en rijk geschilderd",
    prompt:
      "oil painting style, rich textured brushstrokes, classical composition, deep saturated colors, painterly technique, gallery-worthy artwork, dramatic lighting, no text, no real people, no faces, high quality",
  },
  {
    id: "isometrisch",
    naam: "Isometrisch",
    omschrijving: "3D blokjes, game-stijl",
    prompt:
      "isometric 3D illustration, clean geometric perspective, bright colors, game-like objects and environments, pixel art inspired, detailed miniature world, colorful and cheerful, no text, no real people, no faces, high quality",
  },
];

export const STANDAARD_STIJL_ID = "technicolor";

export function getStijlPrompt(stijlId: string): string {
  const stijl = AFBEELDING_STIJLEN.find((s) => s.id === stijlId);
  return stijl?.prompt ?? AFBEELDING_STIJLEN[0].prompt;
}
