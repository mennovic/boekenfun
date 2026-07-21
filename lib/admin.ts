import { createClient } from "@/lib/supabase/server";

export async function controleerAdmin(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_admin");
  return data === true;
}
