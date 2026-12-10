"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { cx } from "@/lib/format";

const SHOW_AFTER = 600; // px scrolled before the button appears

/** "Back to top" button that fades in once the customer has scrolled down a long way. */
export function ScrollTop() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > SHOW_AFTER);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true }); // passive: never blocks scrolling
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <button
      type="button"
      aria-label="ກັບຂຶ້ນເທິງສຸດ"
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
      // scroll-behavior: smooth on <html> (globals.css) makes this glide, and honors reduced motion.
      onClick={() => window.scrollTo({ top: 0 })}
      className={cx(
        "fixed right-4 bottom-5 z-30 grid size-12 cursor-pointer place-items-center rounded-2xl border border-line bg-card text-ink shadow-[0_6px_18px_rgba(0,0,0,.18)] transition-all duration-300",
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0",
      )}
    >
      <Icon name="chevron" size={22} className="-rotate-90" />
    </button>
  );
}
