import type { ReactNode } from "react";

import Logo from "../ui/Logo";

const POINTS = [
  { title: "Kaspi, Halyk and cash in one total", text: "Upload your PDF statements and add what you spent in cash." },
  { title: "See what is left of your budget", text: "Remaining budget for the dates every source covers." },
  { title: "Your statements are not kept", text: "PDFs are read once and discarded. Only card endings are saved." },
];

/**
 * Sign-in and sign-up. The right side shows what the product answers — one number for
 * the month — as a sample of the overview card, instead of decorative shapes.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-surface">
      <div className="flex w-full flex-col px-6 pt-6 pb-10 sm:px-10 lg:w-[52%] lg:px-16">
        <Logo />
        <div className="flex grow items-center py-10">
          <div className="mx-auto w-full max-w-sm">{children}</div>
        </div>
      </div>

      <aside className="hidden grow flex-col justify-center gap-10 bg-canvas p-12 lg:flex xl:p-16">
        <div className="max-w-md rounded-[28px] bg-wallet p-8 text-white shadow-2xl shadow-black/10" aria-hidden="true">
          <p className="text-[0.9375rem] text-white/70">1 Nov – 24 Nov, example</p>
          <p className="mt-1 text-[1.0625rem] font-medium text-white/90">Left to spend in November</p>
          <p className="num mt-1 text-[3.5rem] leading-none font-semibold tracking-[-0.04em]">38 450 ₸</p>
          <p className="mt-2 text-[0.9375rem] text-white/70">of 150 000 ₸ budget</p>
          <div className="mt-6 flex h-3 overflow-hidden rounded-full bg-white/12">
            <span className="h-full w-[62%] bg-lime" />
            <span className="h-full w-[12%] bg-lime/55" />
          </div>
        </div>

        <ul className="max-w-md space-y-5">
          {POINTS.map((p) => (
            <li key={p.title}>
              <p className="text-[1.0625rem] font-semibold tracking-[-0.01em]">{p.title}</p>
              <p className="mt-0.5 text-[0.9375rem] text-muted">{p.text}</p>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
