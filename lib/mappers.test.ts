import { describe, it, expect } from "vitest";
import { rowToBoat, rowToDamage, damageToRow, rowToRental, rentalToRow, rowWithDamagesToRental, toTimestamp } from "./mappers";
import type { Rental, Damage } from "./types";

describe("rowToBoat", () => {
  it("maps a boat row to a Boat", () => {
    expect(rowToBoat({ id: "b1", name: "Tind", registration: "AB-1", available: true }))
      .toEqual({ id: "b1", name: "Tind", registration: "AB-1", available: true });
  });
  it("defaults missing registration/available", () => {
    expect(rowToBoat({ id: "b1", name: "Tind", registration: null, available: null }))
      .toEqual({ id: "b1", name: "Tind", registration: "", available: true });
  });
});

describe("damage <-> row", () => {
  const damage: Damage = {
    id: "d1", view: "stb", px: 10.5, py: 20.25,
    photoPaths: ["damage-photos/r1/d1-0.jpg"], desc: "scratch",
    date: 1700000000000, repairedAt: null,
  };
  it("damageToRow flattens for the damages table", () => {
    expect(damageToRow(damage, "r1", "b1", "checkout")).toEqual({
      id: "d1", rental_id: "r1", boat_id: "b1", phase: "checkout",
      view: "stb", px: 10.5, py: 20.25,
      photo_paths: ["damage-photos/r1/d1-0.jpg"], description: "scratch",
      repaired_at: null, created_at: new Date(1700000000000).toISOString(),
    });
  });
  it("rowToDamage round-trips", () => {
    const row = damageToRow(damage, "r1", "b1", "checkout");
    expect(rowToDamage(row)).toEqual(damage);
  });
  it("rowToDamage defaults null photo_paths to empty array", () => {
    const row = { ...damageToRow(damage, "r1", "b1", "checkout"), photo_paths: null };
    expect(rowToDamage(row).photoPaths).toEqual([]);
  });
});

describe("rental <-> row", () => {
  const rental: Rental = {
    id: "r1", createdAt: "2026-06-04T10:00:00.000Z", status: "active",
    guestName: "Jane", guestPhone: "+49", guestEmail: "j@e.com",
    nationality: "DE", idNumber: "X1", idPhotoPath: "id-photos/r1/front.jpg",
    idPhotoBackPath: "", passengerCount: 2, hasLicence: true, licenceNumber: "L1",
    licencePhotoPath: "", birthYear: "1985", bornBefore1980: false,
    boatId: "b1", boatName: "Tind",
    checkoutDate: "2026-06-04T11:00:00.000Z", returnDate: "2026-06-05T11:00:00.000Z",
    actualReturn: "", safetyChecklist: { "Schlüssel übergeben": true },
    checkoutDamages: [], checkinDamages: [],
    checkoutFuel: "Voll", checkinFuel: "",
    rentalFee: "3100 NOK", depositAmount: "5000 NOK", depositReceived: true,
    depositReturned: false, depositDeduction: "", depositDeductionReason: "", signaturePath: "signatures/r1.png",
  };
  it("rentalToRow groups guest/payment and excludes damages", () => {
    const row = rentalToRow(rental);
    expect(row.id).toBe("r1");
    expect(row.status).toBe("active");
    expect(row.boat_id).toBe("b1");
    expect(row.guest).toEqual({
      guestName: "Jane", guestPhone: "+49", guestEmail: "j@e.com",
      nationality: "DE", idNumber: "X1", passengerCount: 2,
      hasLicence: true, licenceNumber: "L1", birthYear: "1985", bornBefore1980: false,
    });
    expect(row.payment).toEqual({
      rentalFee: "3100 NOK", depositAmount: "5000 NOK", depositReceived: true,
      depositReturned: false, depositDeduction: "", depositDeductionReason: "",
    });
    expect(row.signature_path).toBe("signatures/r1.png");
    expect("checkoutDamages" in row).toBe(false);
  });
  it("rowToRental rebuilds the flat Rental (damages injected separately)", () => {
    const row = rentalToRow(rental);
    const rebuilt = rowToRental(row, [], []);
    expect(rebuilt).toEqual(rental);
  });
  it("rowToRental injects checkout/checkin damages", () => {
    const row = rentalToRow(rental);
    const d: Damage = { id: "d1", view: "bb", px: 1, py: 2, photoPaths: [], desc: "", date: 1, repairedAt: null };
    const rebuilt = rowToRental(row, [d], []);
    expect(rebuilt.checkoutDamages).toEqual([d]);
    expect(rebuilt.checkinDamages).toEqual([]);
  });
  it("rowWithDamagesToRental splits embedded damages by phase", () => {
    const out: Damage = { id: "d1", view: "bb", px: 1, py: 2, photoPaths: [], desc: "", date: 1, repairedAt: null };
    const back: Damage = { ...out, id: "d2" };
    const row = {
      ...rentalToRow(rental),
      damages: [damageToRow(out, "r1", "b1", "checkout"), damageToRow(back, "r1", "b1", "checkin")],
    };
    const rebuilt = rowWithDamagesToRental(row);
    expect(rebuilt).toEqual({ ...rental, checkoutDamages: [out], checkinDamages: [back] });
    expect(rowWithDamagesToRental({ ...rentalToRow(rental), damages: null })).toEqual(rental);
  });
});

describe("legacy English values", () => {
  it("rowToRental shows old English checklist keys and fuel levels in German", () => {
    const row = { id: "r1", safety_checklist: { "Fire extinguisher": true, "Key handed over": false, "Feuerlöscher extra": true }, checkout_fuel: "Full", checkin_fuel: "Half" };
    const r = rowToRental(row, [], []);
    expect(r.safetyChecklist).toEqual({ "Feuerlöscher": true, "Schlüssel übergeben": false, "Feuerlöscher extra": true });
    expect(r.checkoutFuel).toBe("Voll");
    expect(r.checkinFuel).toBe("Halb");
  });
  it("keeps German and unknown values unchanged", () => {
    const r = rowToRental({ id: "r1", safety_checklist: { "Foo": false }, checkout_fuel: "3/4", checkin_fuel: "" }, [], []);
    expect(r.safetyChecklist).toEqual({ "Foo": false });
    expect(r.checkoutFuel).toBe("3/4");
    expect(r.checkinFuel).toBe("");
  });
});

describe("toTimestamp", () => {
  it("treats a datetime-local value as device-local time, not UTC", () => {
    const local = "2026-12-03T15:00";
    const d = new Date(toTimestamp(local)!);
    expect(d.getHours()).toBe(15);
    expect(d.getMinutes()).toBe(0);
    expect(toTimestamp(local)!.endsWith("Z")).toBe(true);
  });
  it("keeps the instant of values that already have an offset", () => {
    expect(toTimestamp("2026-12-03T14:00:00+00:00")).toBe("2026-12-03T14:00:00.000Z");
  });
  it("maps empty to null", () => {
    expect(toTimestamp("")).toBeNull();
  });
});
