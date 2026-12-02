import type { IconType } from "react-icons";
import {
  LuArrowLeftRight,
  LuBanknote,
  LuBookOpen,
  LuBus,
  LuCoffee,
  LuHeartPulse,
  LuReceipt,
  LuShirt,
  LuShoppingCart,
  LuSmartphone,
  LuTicket,
  LuTruck,
  LuUndo2,
  LuUser,
} from "react-icons/lu";

import { formatDay, formatKzt } from "../../lib/format";
import type { OverviewTransaction } from "../../lib/types";

const CATEGORY_ICONS: Record<string, IconType> = {
  Groceries: LuShoppingCart,
  "Cafés": LuCoffee,
  "Food delivery": LuTruck,
  Transport: LuBus,
  Study: LuBookOpen,
  Subscriptions: LuReceipt,
  Clothing: LuShirt,
  Health: LuHeartPulse,
  "Mobile and internet": LuSmartphone,
  Entertainment: LuTicket,
  "Transfers to people": LuUser,
  "Cash, unspecified": LuBanknote,
};

const NOTES: Partial<Record<OverviewTransaction["kind"], string>> = {
  own_transfer: "Own-account transfer, not counted",
  withdrawal: "Cash withdrawal, not a purchase",
  refund: "Refund, reduces spending",
  income: "Income",
  transfer_in: "Income",
};

interface Props {
  tx: OverviewTransaction;
  categories?: string[];
  onCategoryChange?: (category: string) => void;
  /** Mark a transfer as the student's own money (true) or undo the mark (false). */
  onOwnTransfer?: (own: boolean) => void;
  saving?: boolean;
}

export default function TransactionRow({ tx, categories, onCategoryChange, onOwnTransfer, saving }: Props) {
  const incoming = tx.amount > 0;
  const Icon =
    tx.kind === "own_transfer"
      ? LuArrowLeftRight
      : tx.kind === "withdrawal"
        ? LuBanknote
        : tx.kind === "refund"
          ? LuUndo2
          : CATEGORY_ICONS[tx.category] ?? LuReceipt;
  const note = tx.excluded_reason === "duplicate" ? "Removed: same purchase twice" : NOTES[tx.kind];
  const muted = Boolean(tx.excluded_reason) || tx.kind === "own_transfer" || tx.kind === "withdrawal";

  return (
    <div className={`flex items-center gap-3.5 rounded-xl px-2 py-3 ${muted ? "opacity-60" : ""}`}>
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-primary-soft text-lg text-primary"
        aria-hidden="true"
      >
        <Icon />
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className={`truncate text-[0.9375rem] font-medium text-ink ${tx.excluded_reason ? "line-through" : ""}`}>
            {tx.description || tx.operation}
          </p>
          <p className="mt-0.5 truncate text-[0.8125rem] text-muted">
            {formatDay(tx.date)}, {tx.account.label}
            {note && <span>. {note}</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {tx.own_transfer_toggle && onOwnTransfer ? (
            <button
              type="button"
              className="h-8 cursor-pointer rounded-full bg-primary-soft pointer-coarse:h-11 px-3 text-[0.8125rem] font-semibold text-primary transition-[filter] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={saving}
              title={
                tx.own_transfer_toggle === "mark"
                  ? "This went to or came from my own account at another bank"
                  : "Count this transfer again"
              }
              aria-label={
                tx.own_transfer_toggle === "mark"
                  ? `Mark ${tx.description || "transfer"} as my own transfer`
                  : `Undo own transfer for ${tx.description || "transfer"}`
              }
              onClick={() => onOwnTransfer(tx.own_transfer_toggle === "mark")}
            >
              {tx.own_transfer_toggle === "mark" ? "Mine" : "Undo"}
            </button>
          ) : null}
          {tx.category_editable && categories && onCategoryChange ? (
            <select
              aria-label={`Category for ${tx.description}`}
              className="field h-8 max-w-40 pointer-coarse:h-11 rounded-full pr-7 text-[0.8125rem]"
              value={tx.category}
              disabled={saving}
              onChange={(e) => onCategoryChange(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          ) : null}
          <span className={`num min-w-24 text-right text-[0.9375rem] font-semibold ${incoming ? "text-ok" : "text-ink"}`}>
            {incoming ? "+" : "−"}
            {formatKzt(Math.abs(tx.amount))}
          </span>
        </div>
      </div>
    </div>
  );
}
