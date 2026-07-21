"use server";

import { createClient } from "@/lib/supabase/server";
import { controleerAdmin } from "@/lib/admin";
import { revalidatePath } from "next/cache";

async function vereistAdmin() {
  const isAdmin = await controleerAdmin();
  if (!isAdmin) throw new Error("Geen toegang.");
}

export async function verbergInhoud(type: "lijstje" | "item" | "reactie", id: number) {
  await vereistAdmin();
  const supabase = await createClient();
  const tabel = type === "lijstje" ? "lijstjes" : type === "item" ? "items" : "reacties";
  await supabase.from(tabel).update({ verborgen: true }).eq("id", id);
  revalidatePath("/beheer");
}

export async function herstelInhoud(type: "lijstje" | "item" | "reactie", id: number) {
  await vereistAdmin();
  const supabase = await createClient();
  const tabel = type === "lijstje" ? "lijstjes" : type === "item" ? "items" : "reacties";
  await supabase.from(tabel).update({ verborgen: false }).eq("id", id);
  revalidatePath("/beheer");
}

export async function verwijderInhoud(type: "lijstje" | "item" | "reactie", id: number) {
  await vereistAdmin();
  const supabase = await createClient();
  const tabel = type === "lijstje" ? "lijstjes" : type === "item" ? "items" : "reacties";
  await supabase.from(tabel).delete().eq("id", id);
  revalidatePath("/beheer");
}

export async function blokkeerGebruiker(gebruikerId: string) {
  await vereistAdmin();
  const supabase = await createClient();
  await supabase.from("gebruikers").update({ geblokkeerd: true }).eq("id", gebruikerId);
  revalidatePath("/beheer");
}

export async function handelMeldingAf(meldingId: number) {
  await vereistAdmin();
  const supabase = await createClient();
  await supabase.from("meldingen").update({ afgehandeld: true }).eq("id", meldingId);
  revalidatePath("/beheer");
}

export async function adminVerwijderLijstje(id: number) {
  await vereistAdmin();
  const supabase = await createClient();
  await supabase.from("lijstjes").delete().eq("id", id);
  revalidatePath("/beheer");
}
