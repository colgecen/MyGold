import { useTranslation } from "react-i18next";
import { Modal } from "@/components/modal";
import { NAV_ITEMS } from "@/lib/nav";

export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal open={open} onClose={onClose} title={t("shortcuts.title")} size="sm">
      <div className="space-y-5">
        <div>
          <p className="label mb-2">{t("shortcuts.navigation")}</p>
          <ul className="space-y-1.5 text-sm">
            {NAV_ITEMS.map((item) => (
              <li key={item.path} className="flex items-center justify-between gap-4">
                <span className="text-muted">{t(`nav.${item.labelKey.split(".")[1]}`)}</span>
                <kbd className="rounded border border-line bg-raised px-2 py-0.5 font-mono text-xs text-fg">
                  Alt + {item.shortcut}
                </kbd>
              </li>
            ))}
          </ul>
        </div>
        <div className="divider" />
        <div>
          <p className="label mb-2">{t("common.keyboardShortcuts")}</p>
          <ul className="space-y-1.5 text-sm">
            <li className="flex items-center justify-between gap-4">
              <span className="text-muted">{t("shortcuts.search")}</span>
              <kbd className="rounded border border-line bg-raised px-2 py-0.5 font-mono text-xs text-fg">
                /
              </kbd>
            </li>
            <li className="flex items-center justify-between gap-4">
              <span className="text-muted">{t("shortcuts.theme")}</span>
              <kbd className="rounded border border-line bg-raised px-2 py-0.5 font-mono text-xs text-fg">
                Alt + T
              </kbd>
            </li>
            <li className="flex items-center justify-between gap-4">
              <span className="text-muted">{t("shortcuts.help")}</span>
              <kbd className="rounded border border-line bg-raised px-2 py-0.5 font-mono text-xs text-fg">
                ?
              </kbd>
            </li>
          </ul>
        </div>
        <p className="text-xs text-muted">{t("common.pressEscape")}</p>
      </div>
    </Modal>
  );
}
