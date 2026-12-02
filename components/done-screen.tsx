"use client";
import { Check, Download, Send } from "lucide-react";
import Button from "@/components/ui/button";

export default function DoneScreen({ title, sub, pdfLabel, onDownload, email, onSend, sending, sent }: {
  title: string; sub: string; pdfLabel: string; onDownload: () => void;
  email: string; onSend: () => void; sending: boolean; sent: boolean;
}) {
  return (
    <div className="step-enter flex h-full flex-col items-center justify-center gap-8 px-5 text-center sm:gap-10 sm:px-8">
      <div className="grid h-28 w-28 place-items-center rounded-full bg-ok text-white shadow-[0_18px_40px_-12px_rgba(31,157,85,.6)]">
        <Check className="h-14 w-14" strokeWidth={2.6} />
      </div>
      <div>
        <h1 className="text-[32px] font-extrabold sm:text-[40px] tracking-[-0.035em]">{title}</h1>
        <p className="mt-1 text-[19px] text-ink-2">{sub}</p>
      </div>
      <div className="flex w-full max-w-md flex-col gap-3">
        {email && (
          <Button size="lg" onClick={onSend} disabled={sending || sent}>
            {sent ? <><Check className="h-5 w-5" /> An {email} gesendet</> : sending ? "Wird gesendet…" : <><Send className="h-5 w-5" /> An {email} senden</>}
          </Button>
        )}
        <Button size="lg" variant="glass" onClick={onDownload}><Download className="h-5 w-5" /> {pdfLabel} herunterladen</Button>
        <Button size="lg" variant="glass" onClick={() => { window.location.href = "/"; }}>Zur Übersicht</Button>
      </div>
    </div>
  );
}
