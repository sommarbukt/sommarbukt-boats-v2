"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getBoats } from "@/lib/storage";
import { getErrorMessage } from "@/lib/utils";
import type { Boat } from "@/lib/types";
import Button, { IconButton } from "@/components/ui/button";
import { List, Row } from "@/components/ui/list";
import { ArrowLeft, Check } from "lucide-react";

export default function ConfigPage() {
  const router = useRouter();
  const [boats, setBoats] = useState<Boat[]>([]);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setBoats(await getBoats());
      } catch (error) {
        alert(getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      const supabase = createClient();
      for (const b of boats) {
        const { error } = await supabase.from("boats").update({ registration: b.registration }).eq("id", b.id);
        if (error) throw new Error(error.message);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (error) {
      alert(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center px-5 pt-5 sm:px-8 sm:pt-7">
        <IconButton label="Zurück" onClick={() => router.push("/")}><ArrowLeft className="h-5 w-5" /></IconButton>
      </div>
      <h1 className="px-5 pt-4 text-[32px] sm:px-8 sm:pt-6 sm:text-[40px] font-extrabold leading-tight tracking-[-0.035em]">Einstellungen</h1>
      <p className="px-5 pb-4 text-[16px] text-ink-2 sm:px-8 sm:pb-6 sm:text-[18px]">Kennzeichen der Boote</p>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 sm:px-8">
        {loading ? <div className="glass h-32 animate-pulse" /> : (
          <List>
            {boats.map(boat => (
              <Row key={boat.id} label={boat.name} htmlFor={`reg-${boat.id}`}>
                <input
                  id={`reg-${boat.id}`}
                  className="row-input"
                  value={boat.registration}
                  onChange={e => setBoats(prev => prev.map(b => b.id === boat.id ? { ...b, registration: e.target.value } : b))}
                  placeholder="Kennzeichen"
                />
              </Row>
            ))}
          </List>
        )}
      </div>
      <div className="px-5 pb-5 sm:px-8 sm:pb-8">
        <Button size="lg" className="w-full" onClick={save} disabled={saving || loading}>
          {saved ? <><Check className="h-5 w-5" /> Gespeichert</> : saving ? "Speichern…" : "Speichern"}
        </Button>
      </div>
    </div>
  );
}
