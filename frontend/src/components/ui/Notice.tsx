import type { ReactNode } from "react";
import { LuCircleAlert, LuCircleCheck, LuInfo, LuTriangleAlert } from "react-icons/lu";

const STYLES = {
  info: { box: "bg-primary-soft", icon: <LuInfo className="text-primary" /> },
  ok: { box: "bg-ok-soft", icon: <LuCircleCheck className="text-ok" /> },
  warn: { box: "bg-warn-soft", icon: <LuTriangleAlert className="text-warn" /> },
  error: { box: "bg-danger-soft", icon: <LuCircleAlert className="text-danger" /> },
};

export default function Notice({
  tone = "info",
  children,
}: {
  tone?: keyof typeof STYLES;
  children: ReactNode;
}) {
  const style = STYLES[tone];
  return (
    <div
      className={`flex gap-3 rounded-md px-4 py-3 text-sm leading-relaxed text-ink ${style.box}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <span className="mt-0.5 shrink-0 text-lg" aria-hidden="true">
        {style.icon}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function ErrorList({ errors }: { errors: { message: string }[] }) {
  if (!errors.length) return null;
  return (
    <Notice tone="error">
      {errors.length === 1 ? (
        errors[0].message
      ) : (
        <ul className="list-disc space-y-1 pl-4">
          {errors.map((e, i) => (
            <li key={i}>{e.message}</li>
          ))}
        </ul>
      )}
    </Notice>
  );
}
