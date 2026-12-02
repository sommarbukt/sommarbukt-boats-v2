"use client";
import { useEffect, useRef } from "react";
import SignatureCanvas from "react-signature-canvas";

interface Props {
  value: string;
  onChange: (dataUrl: string) => void;
  name: string;
}

/** Fills its parent. A restored draft signature is redrawn so the guest sees what will be saved. */
export default function SignaturePad({ value, onChange, name }: Props) {
  const sigRef = useRef<SignatureCanvas>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    const redraw = () => { if (valueRef.current && sigRef.current?.isEmpty()) sigRef.current.fromDataURL(valueRef.current); };
    redraw();
    // The library clears the canvas on every window resize (Android URL bar, keyboard); put the signature back.
    const onResize = () => setTimeout(redraw, 0);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const clear = () => {
    sigRef.current?.clear();
    onChange("");
  };

  const handleEnd = () => {
    if (sigRef.current && !sigRef.current.isEmpty()) onChange(sigRef.current.toDataURL("image/png"));
  };

  return (
    <div className="glass flex min-h-[220px] flex-1 flex-col gap-3 p-5 short:min-h-[170px] short:p-4">
      <div className="flex items-center justify-between text-[18px]">
        <span className="font-semibold">Unterschrift {name}</span>
        <button type="button" onClick={clear} className="font-semibold text-fjord">Löschen</button>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-white/85">
        <SignatureCanvas
          ref={sigRef}
          canvasProps={{ className: "absolute inset-0 h-full w-full touch-none", "aria-label": "Unterschriftsfeld" } as React.CanvasHTMLAttributes<HTMLCanvasElement>}
          penColor="#0B1426"
          minWidth={1.5}
          maxWidth={3}
          onEnd={handleEnd}
        />
        <div className="pointer-events-none absolute inset-x-10 bottom-11 border-t-[1.5px] border-ink/20" />
        {!value && <span className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-[15px] text-ink-3">Hier unterschreiben</span>}
      </div>
    </div>
  );
}
