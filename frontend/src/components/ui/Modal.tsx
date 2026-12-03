import { Dialog } from "@base-ui/react/dialog";
import { Drawer } from "@base-ui/react/drawer";
import type { ReactNode } from "react";
import { LuX } from "react-icons/lu";

import { t } from "../../i18n";
import { useMediaQuery } from "../../lib/useMediaQuery";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/**
 * Confirmation dialogs. Focus trap, Escape, scroll lock and focus return come from the
 * library instead of hand-written code: Base UI Dialog on wide screens, and a Base UI
 * Drawer bottom sheet on phones that can be dragged down to close, like a native sheet.
 */
export default function Modal({ isOpen, onClose, title, children }: Props) {
  const wide = useMediaQuery("(min-width: 640px)");
  const onOpenChange = (open: boolean) => {
    if (!open) onClose();
  };

  if (!wide) {
    return (
      <Drawer.Root open={isOpen} onOpenChange={onOpenChange}>
        <Drawer.Portal>
          <Drawer.Backdrop className="fixed inset-0 z-50 min-h-dvh bg-black opacity-[calc(0.4*(1-var(--drawer-swipe-progress)))] transition-opacity duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0" />
          <Drawer.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
            <Drawer.Popup className="max-h-[92dvh] w-full [transform:translateY(var(--drawer-swipe-movement-y))] overflow-y-auto overscroll-contain rounded-t-[22px] bg-surface px-5 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none transition-transform duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:[transform:translateY(100%)] data-starting-style:[transform:translateY(100%)] data-swiping:select-none">
              <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-surface-3" aria-hidden="true" />
              <Drawer.Content>
                <Drawer.Title className="section-title mb-3">{title}</Drawer.Title>
                <div className="space-y-4">{children}</div>
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/35 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[20px] bg-surface p-6 shadow-2xl ring-1 ring-line outline-none transition-[scale,opacity] duration-200 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
          <div className="mb-3 flex items-start justify-between gap-4">
            <Dialog.Title className="section-title">{title}</Dialog.Title>
            <Dialog.Close
              className="-m-1.5 flex h-8 w-8 shrink-0 pointer-coarse:h-11 pointer-coarse:w-11 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
              aria-label={t("common.close")}
            >
              <LuX size={18} />
            </Dialog.Close>
          </div>
          <div className="space-y-4">{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
