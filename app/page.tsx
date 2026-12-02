"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getBoats, getRentals } from "@/lib/storage";
import { Boat, Rental } from "@/lib/types";
import { cn, formatNok, formatShortDate, formatWeekdayTime, getErrorMessage, parseNok } from "@/lib/utils";
import Button, { IconButton } from "@/components/ui/button";
import Sheet from "@/components/ui/sheet";
import { ChevronRight, LogOut, MoreHorizontal, Search, Settings, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function Dashboard() {
  const router = useRouter();
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [boats, setBoats] = useState<Boat[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [b, r] = await Promise.all([getBoats(), getRentals()]);
        setBoats(b);
        setRentals(r);
      } catch (error) {
        alert(getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const logout = async () => {
    if (!confirm("Auf diesem Gerät abmelden?")) return;
    // Drafts can hold guest data; don't leave them for the next person on a shared device.
    try {
      Object.keys(localStorage).filter(k => k === "rental-draft" || k.startsWith("return-draft-")).forEach(k => localStorage.removeItem(k));
    } catch {}
    await createClient().auth.signOut();
    window.location.href = "/login";
  };

  const list = useMemo(() => {
    if (search === null) return rentals.filter(r => r.status === "completed");
    const q = search.trim().toLowerCase();
    return rentals.filter(r => !q || r.guestName.toLowerCase().includes(q) || r.boatName.toLowerCase().includes(q));
  }, [rentals, search]);

  const today = new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
        <img src="/brand/logo-icon.svg" alt="Sommarbukt" className="h-12 w-12" />
        <div className="flex gap-2.5">
          <IconButton label="Suchen" onClick={() => setSearch(search === null ? "" : null)}>
            {search === null ? <Search className="h-5 w-5" /> : <X className="h-5 w-5" />}
          </IconButton>
          <IconButton label="Mehr" onClick={() => setMenu(true)}><MoreHorizontal className="h-5 w-5" /></IconButton>
        </div>
      </div>

      <h1 className="px-5 pt-4 text-[34px] font-extrabold leading-tight tracking-[-0.035em] sm:px-8 sm:pt-6 sm:text-[44px]">Boote</h1>
      <p className="px-5 pb-4 text-[16px] text-ink-2 sm:px-8 sm:pb-6 sm:text-[18px]">{today}</p>

      {/* Fits the tablet without scrolling; scrolls only where the screen is smaller than the content. */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-5 sm:gap-5 sm:px-8 sm:pb-8 [&>*]:shrink-0">
        {search === null && (
          <div className={cn("grid grid-cols-1 gap-3 sm:gap-4", boats.length >= 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
            {loading && [0, 1].map(i => <div key={i} className="glass h-24 animate-pulse sm:h-[340px]" />)}
            {boats.map(b => (
              <BoatTile key={b.id} boat={b} rental={rentals.find(r => r.status === "active" && r.boatId === b.id)} />
            ))}
          </div>
        )}

        {search === null ? (
          <h2 className="px-1 pt-2 text-[20px] font-bold tracking-tight sm:text-[22px]">Zuletzt zurück</h2>
        ) : (
          <div className="glass flex shrink-0 items-center gap-3 px-5">
            <Search className="h-5 w-5 text-ink-3" />
            <input
              autoFocus
              aria-label="Mieten suchen"
              className="row-input h-16"
              placeholder="Name oder Boot"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        )}

        <div className="glass min-h-[220px] flex-1 !shrink divide-y divide-ink/[.07] overflow-y-auto">
          {!loading && list.length === 0 && (
            <p className="px-6 py-6 text-[17px] text-ink-3">{search ? "Keine Treffer" : "Noch keine abgeschlossenen Mieten"}</p>
          )}
          {list.map(r => <RentalRow key={r.id} rental={r} onClick={() => router.push(`/rental/${r.id}`)} />)}
        </div>
      </div>

      {menu && (
        <Sheet title="Mehr" onClose={() => setMenu(false)}>
          <div className="glass divide-y divide-ink/[.07] overflow-hidden">
            <button type="button" onClick={() => router.push("/config")} className="flex min-h-[64px] w-full items-center gap-4 px-5 text-left text-[18px] font-medium hover:bg-white/40">
              <Settings className="h-5 w-5 text-ink-2" /> Einstellungen <ChevronRight className="ml-auto h-5 w-5 text-ink-3" />
            </button>
            <button type="button" onClick={logout} className="flex min-h-[64px] w-full items-center gap-4 px-5 text-left text-[18px] font-medium text-danger hover:bg-white/40">
              <LogOut className="h-5 w-5" /> Abmelden
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

function BoatTile({ boat, rental }: { boat: Boat; rental?: Rental }) {
  const router = useRouter();
  const overdue = !!rental?.returnDate && new Date(rental.returnDate) < new Date();
  const status = rental ? `${rental.guestName} · ${overdue ? "überfällig seit" : "zurück"}` : "Am Steg";
  const big = rental ? formatWeekdayTime(rental.returnDate) : "Frei";
  const bigColor = cn(!rental && "text-ok", overdue && "text-warn");
  const open = () => rental && router.push(`/rental/${rental.id}`);
  const action = rental
    ? <Button className="shrink-0" onClick={() => router.push(`/rental/${rental.id}/return`)}>Rückgabe</Button>
    : <Button className="shrink-0" variant="fjord" onClick={() => router.push(`/rental/new?boat=${boat.id}`)}>Übergabe</Button>;
  const label = rental ? `${boat.name}: Miete von ${rental.guestName} öffnen` : undefined;

  return (
    <div className="glass flex items-center gap-3 p-3 sm:flex-col sm:items-stretch sm:gap-4 sm:p-5">
      {/* Phone: one compact row per boat. */}
      <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left sm:hidden" onClick={open} disabled={!rental} aria-label={label}>
        <img src="/boats/steuerbord.png" alt="" className="w-20 shrink-0 rounded-xl bg-white px-1.5 py-1" />
        <span className="min-w-0">
          <span className="block truncate text-[19px] font-extrabold tracking-tight">{boat.name}</span>
          <span className="block truncate text-[15px] text-ink-2">
            {rental ? <>{overdue ? "überfällig · " : "zurück "}<b className={cn("font-bold text-ink", bigColor)}>{big}</b></> : <b className="font-bold text-ok">Frei</b>}
          </span>
        </span>
      </button>
      {/* Tablet: a tile with the boat, status and return time. */}
      <button type="button" className="hidden flex-col gap-4 text-left sm:flex" onClick={open} disabled={!rental} aria-label={label}>
        <span className="truncate text-[24px] font-extrabold tracking-tight">{boat.name}</span>
        <img src="/boats/steuerbord.png" alt="" className="w-full rounded-2xl bg-white px-3 py-2" />
        <span className="truncate text-[16px] text-ink-2">{status}</span>
        <span className={cn("-mt-3 whitespace-nowrap text-[28px] font-extrabold tracking-[-0.03em]", bigColor)}>{big}</span>
      </button>
      {action}
    </div>
  );
}

function RentalRow({ rental, onClick }: { rental: Rental; onClick: () => void }) {
  const deduction = parseNok(rental.depositDeduction);
  return (
    <button type="button" onClick={onClick} className="flex min-h-[56px] w-full items-center gap-3 px-4 text-left text-[17px] transition hover:bg-white/40 sm:min-h-[64px] sm:gap-4 sm:px-6 sm:text-[18px]">
      <span className="min-w-[7rem] flex-1 truncate font-medium">{rental.guestName || "Ohne Namen"}</span>
      {rental.status === "active" && <span className="text-[15px] font-semibold text-fjord">unterwegs</span>}
      {deduction > 0 && <span className="shrink-0 text-[15px] font-semibold text-warn">Abzug {formatNok(deduction)}</span>}
      <span className="shrink-0 text-[15px] text-ink-2"><span className="hidden sm:inline">{rental.boatName} · </span>{formatShortDate(rental.actualReturn || rental.createdAt)}</span>
      <ChevronRight className="h-5 w-5 text-ink-3" />
    </button>
  );
}
