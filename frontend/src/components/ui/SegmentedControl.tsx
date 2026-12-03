import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import type { ReactNode } from "react";

export interface Segment<T extends string> {
  value: T;
  label: ReactNode;
  /** Accessible name when the label is only an icon. */
  ariaLabel?: string;
  lang?: string;
}

interface Props<T extends string> {
  label: string;
  value: T;
  options: Segment<T>[];
  onChange: (value: T) => void;
  size?: "sm" | "md";
  className?: string;
}

/**
 * One-of-several choice (language, theme). Base UI's ToggleGroup gives arrow-key
 * movement between options and the pressed state for screen readers.
 */
export default function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  size = "md",
  className = "",
}: Props<T>) {
  const item =
    size === "sm"
      ? "h-8 min-w-8 px-2.5 text-[0.8125rem] pointer-coarse:h-11 pointer-coarse:min-w-11"
      : "h-9 min-w-9 px-3.5 text-sm pointer-coarse:h-11";

  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      // A single choice: pressing the selected option again must not leave none selected.
      onValueChange={(next) => {
        const picked = next[0] as T | undefined;
        if (picked && picked !== value) onChange(picked);
      }}
      className={`inline-flex max-w-full rounded-[11px] bg-surface-2 p-0.5 ring-1 ring-line ${className}`}
    >
      {options.map((option) => (
        <Toggle
          key={option.value}
          value={option.value}
          aria-label={option.ariaLabel}
          title={option.ariaLabel}
          lang={option.lang}
          className={`inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 truncate rounded-[9px] font-medium whitespace-nowrap text-muted transition-colors select-none hover:text-ink data-pressed:bg-surface data-pressed:text-ink data-pressed:shadow-sm data-pressed:ring-1 data-pressed:ring-line focus-visible:relative focus-visible:z-10 ${item}`}
        >
          {option.label}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
