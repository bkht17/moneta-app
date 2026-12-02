import { getInitials } from "../../lib/format";

export default function CharAvatar({ fullName, className = "h-12 w-12" }: { fullName: string; className?: string }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary ${className}`}
      aria-hidden="true"
    >
      {getInitials(fullName)}
    </div>
  );
}
