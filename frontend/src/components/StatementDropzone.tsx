import { useId, useRef, useState, type DragEvent } from "react";
import { LuUpload } from "react-icons/lu";

import type { Bank } from "../lib/types";

interface Props {
  bank: Bank;
  accountLabel: string;
  busy: boolean;
  /** Smaller variant once the account already has a statement. */
  compact?: boolean;
  onFile: (file: File) => void;
}

const HELP: Record<Bank, { app: string; steps: string }> = {
  kaspi: {
    app: "Kaspi.kz app",
    steps: "Open Kaspi Gold, tap “Выписка” (Statement), choose the period from the 1st of the month and save it as PDF.",
  },
  halyk: {
    app: "Halyk (Homebank) app",
    steps: "Open your card, choose “Выписка” (Statement), set the period from the 1st of the month and download the PDF.",
  },
};

/**
 * D-01 fix: in the pilot a student didn't recognise the small upload icon and could not
 * continue without help. The upload is now a large labelled area that also accepts a
 * dropped file, with a short note on where the PDF comes from.
 */
export default function StatementDropzone({ bank, accountLabel, busy, compact, onFile }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const helpId = useId();
  const [dragging, setDragging] = useState(false);
  const help = HELP[bank];

  const pick = (file: File | undefined) => {
    if (file && !busy) onFile(file);
    if (input.current) input.current.value = "";
  };

  const onDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files?.[0]);
  };

  return (
    <div className="space-y-2">
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      <button
        type="button"
        disabled={busy}
        aria-describedby={helpId}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-dashed text-primary transition-colors disabled:cursor-wait disabled:opacity-60 ${
          compact ? "px-4 py-3 text-sm" : "flex-col px-6 py-6"
        } ${dragging ? "border-primary bg-primary-soft" : "border-primary/40 bg-primary-soft hover:border-primary hover:bg-primary-soft"}`}
      >
        <LuUpload className={compact ? "text-lg" : "text-3xl"} aria-hidden="true" />
        <span className="font-medium">
          {busy ? "Reading the statement…" : compact ? "Upload a newer PDF statement" : `Upload ${accountLabel} PDF statement`}
        </span>
        {!compact && !busy && <span className="text-[0.8125rem] text-muted">Click to choose a file or drop it here · PDF up to 10 MB</span>}
      </button>
      <details id={helpId} className="text-[0.8125rem] text-muted">
        <summary className="cursor-pointer font-medium text-primary">How do I get the PDF?</summary>
        <p className="mt-1">
          In the {help.app}: {help.steps} The file is read once and not stored.
        </p>
      </details>
    </div>
  );
}
