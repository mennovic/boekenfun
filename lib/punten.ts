import type { SupabaseClient } from "@supabase/supabase-js";

export const PUNTEN = {
  LIJSTJE_AANGEMAAKT: 10,
  STEM_UITGEBRACHT: 1,
  REACTIE_GEPLAATST: 3,
} as const;

export async function kenPuntenToe(
  supabase: SupabaseClient<any, any, any>,
  gebruikerId: string,
  aantal: number
): Promise<void> {
  await supabase.rpc("verhoog_punten", { p_gebruiker_id: gebruikerId, p_aantal: aantal });
}
