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

import { categoryLabel, operationLabel, t, type MessageKey } from "../../i18n";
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

const NOTES: Partial<Record<OverviewTransaction["kind"], MessageKey>> = {
  own_transfer: "tx.own",
  withdrawal: "tx.withdrawal",
  refund: "tx.refund",
  income: "tx.income",
  transfer_in: "tx.income",
};

interface Props {
  tx: OverviewTransaction;
  categories?: string[];
  onCategoryChange?: (category: string) => void;
  /** Mark a transfer as the student's own money (true) or undo the mark (false). */
  onOwnTransfer?: (own: boolean) => void;
  saving?: boolean;
  /** In a list grouped by day the date is in the day heading, so the row leaves it out. */
  hideDate?: boolean;
}

export default function TransactionRow({ tx, categories, onCategoryChange, onOwnTransfer, saving, hideDate }: Props) {
  const incoming = tx.amount > 0;
  const Icon =
    tx.kind === "own_transfer"
      ? LuArrowLeftRight
      : tx.kind === "withdrawal"
        ? LuBanknote
        : tx.kind === "refund"
          ? LuUndo2
          : CATEGORY_ICONS[tx.category] ?? LuReceipt;
  const noteKey = tx.excluded_reason === "duplicate" ? "tx.duplicate" : NOTES[tx.kind];
  const note = noteKey ? t(noteKey) : null;
  const name = tx.description || t("tx.transfer");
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
        {/* Wide enough to read; on a phone the category picker wraps below instead. */}
        <div className="min-w-[10rem] flex-1">
          <p className={`truncate text-[0.9375rem] font-medium text-ink ${tx.excluded_reason ? "line-through" : ""}`}>
            {tx.description || operationLabel(tx.operation)}
          </p>
          <p className="mt-0.5 truncate text-[0.8125rem] text-muted">
            {hideDate ? tx.account.label : `${formatDay(tx.date)}, ${tx.account.label}`}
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
                  ? t("tx.markTitle")
                  : t("tx.unmarkTitle")
              }
              aria-label={
                tx.own_transfer_toggle === "mark"
                  ? t("tx.markLabel", { name })
                  : t("tx.unmarkLabel", { name })
              }
              onClick={() => onOwnTransfer(tx.own_transfer_toggle === "mark")}
            >
              {tx.own_transfer_toggle === "mark" ? t("tx.mine") : t("tx.undo")}
            </button>
          ) : null}
          {tx.category_editable && categories && onCategoryChange ? (
            <select
              aria-label={t("tx.categoryFor", { name: tx.description })}
              className="field h-8 max-w-40 pointer-coarse:h-11 rounded-full pr-7 text-[0.8125rem]"
              value={tx.category}
              disabled={saving}
              onChange={(e) => onCategoryChange(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {categoryLabel(c)}
                </option>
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
