"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { ThemePreview } from "@/components/store/ThemePreview";
import { cx } from "@/lib/format";
import { THEME_KEYS, THEMES, type ThemeKey } from "@/lib/themes";
import type { PublicShop } from "@/lib/types";

type Props = { shop: PublicShop; onClose: () => void; onApply: (key: ThemeKey) => void };

/** Bottom-sheet theme chooser; previews render the owner's real products in each theme. */
export function ThemePicker({ shop, onClose, onApply }: Props) {
  const [picked, setPicked] = useState<ThemeKey>(shop.theme);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(32,16,22,.55)]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="ເລືອກແບບໜ້າເວັບຂອງຮ້ານ" onClick={(e) => e.stopPropagation()} className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white">
        <div className="flex items-center justify-between px-4 pt-4 pb-2.5">
          <div>
            <div className="text-[19px] font-bold">ເລືອກແບບໜ້າເວັບຂອງຮ້ານ</div>
            <div className="mt-0.5 text-xs text-[#6E6268]">7 ແບບ ແຕ່ລະແບບຈັດໜ້າຕ່າງກັນ</div>
          </div>
          <button type="button" aria-label="ປິດ" onClick={onClose} className="grid size-11 cursor-pointer place-items-center rounded-full bg-adm-soft text-adm-ink"><Icon name="close" /></button>
        </div>
        <div className="grid min-h-0 flex-auto grid-cols-2 gap-3 overflow-y-auto px-4 pt-1 pb-3 sm:grid-cols-3 md:grid-cols-4">
          {THEME_KEYS.map((key) => (
            <div key={key} className={cx("relative rounded-2xl border-[3px] p-2", picked === key ? "border-adm bg-adm-soft" : "border-[#EADFE3] bg-white")}>
              <ThemePreview shop={{ ...shop, theme: key }} width={148} height={210} />
              <div className="mt-2 text-sm font-bold">{THEMES[key].name}</div>
              <div className="text-xs leading-normal text-[#6E6268]">{THEMES[key].layoutName}</div>
              {/* Overlay button: the preview has its own buttons, so the card itself can't be a <button>. */}
              <button type="button" aria-pressed={picked === key} aria-label={THEMES[key].name} onClick={() => setPicked(key)} className="absolute inset-0 cursor-pointer rounded-2xl" />
            </div>
          ))}
        </div>
        <div className="flex gap-2.5 border-t border-adm-line px-4 pt-3 pb-5">
          <button type="button" onClick={onClose} className="btn-outline">ຍົກເລີກ</button>
          <button type="button" onClick={() => onApply(picked)} className="btn-primary flex-1 text-[17px]">ໃຊ້ແບບນີ້</button>
        </div>
      </div>
    </div>
  );
}
