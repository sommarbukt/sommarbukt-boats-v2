import { createClient } from "@/lib/supabase/client";
import { rowToBoat, rowToDamage, damageToRow, rowWithDamagesToRental, rentalToRow } from "@/lib/mappers";
import { deletePaths } from "@/lib/upload";
import type { Boat, Damage, Rental } from "./types";

export async function getBoats(): Promise<Boat[]> {
  const supabase = createClient();
  const { data, error } = await supabase.from("boats").select("*").order("name");
  if (error) throw new Error(`Boote konnten nicht geladen werden: ${error.message}`);
  return (data ?? []).map(rowToBoat);
}

/** Active (non-repaired) damages for a boat, used to show history on new rentals. */
export async function getBoatDamages(boatId: string): Promise<Damage[]> {
  if (!boatId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("damages")
    .select("*")
    .eq("boat_id", boatId)
    .is("repaired_at", null)
    .order("created_at");
  if (error) throw new Error(`Bootsschäden konnten nicht geladen werden: ${error.message}`);
  return (data ?? []).map(rowToDamage);
}

export async function getRentals(): Promise<Rental[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("rentals")
    .select("*, damages(*)")
    .order("created_at", { ascending: false })
    .order("created_at", { referencedTable: "damages" });
  if (error) throw new Error(`Mieten konnten nicht geladen werden: ${error.message}`);
  return (data ?? []).map(rowWithDamagesToRental);
}

export async function getRental(id: string): Promise<Rental | undefined> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("rentals")
    .select("*, damages(*)")
    .eq("id", id)
    .order("created_at", { referencedTable: "damages" })
    .maybeSingle();
  if (error) throw new Error(`Miete konnte nicht geladen werden: ${error.message}`);
  return data ? rowWithDamagesToRental(data) : undefined;
}

/**
 * Saves a rental (upsert) and its damages. The DB partial unique index
 * `one_active_rental_per_boat` enforces one active rental per boat; a violation
 * surfaces as a friendly error.
 */
export async function saveRental(rental: Rental): Promise<void> {
  const supabase = createClient();

  const { error: rentalError } = await supabase.from("rentals").upsert(rentalToRow(rental));
  if (rentalError) {
    if (rentalError.code === "23505") {
      throw new Error("Dieses Boot ist schon unterwegs. Bitte zuerst die Rückgabe abschließen.");
    }
    throw new Error(`Miete konnte nicht gespeichert werden: ${rentalError.message}`);
  }

  const rows = [
    ...rental.checkoutDamages.map((d) => damageToRow(d, rental.id, rental.boatId, "checkout")),
    ...rental.checkinDamages.map((d) => damageToRow(d, rental.id, rental.boatId, "checkin")),
  ];
  if (rows.length) {
    const { error: dmgError } = await supabase.from("damages").upsert(rows);
    if (dmgError) throw new Error(`Schäden konnten nicht gespeichert werden: ${dmgError.message}`);
  }
}

/** Soft-delete: hides a damage from new rentals but keeps it on its original rental. */
export async function markDamageRepaired(damageId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("damages")
    .update({ repaired_at: new Date().toISOString() })
    .eq("id", damageId);
  if (error) throw new Error(`Schaden konnte nicht als repariert markiert werden: ${error.message}`);
}

export async function deleteRental(id: string): Promise<void> {
  const supabase = createClient();

  const rental = await getRental(id);
  if (rental) {
    const photoPaths = [
      rental.idPhotoPath,
      rental.idPhotoBackPath,
      rental.licencePhotoPath,
      rental.signaturePath,
      ...rental.checkoutDamages.flatMap((d) => d.photoPaths),
      ...rental.checkinDamages.flatMap((d) => d.photoPaths),
    ];
    await deletePaths(photoPaths);
  }

  // damages rows are removed via ON DELETE CASCADE
  const { error } = await supabase.from("rentals").delete().eq("id", id);
  if (error) throw new Error(`Miete konnte nicht gelöscht werden: ${error.message}`);
}
