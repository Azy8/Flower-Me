import { Icon } from "@/components/icons";
import { contactLinks, type ContactLink } from "@/lib/contact";
import { cx } from "@/lib/format";
import type { Contacts } from "@/lib/types";

const ICON: Partial<Record<ContactLink["kind"], "phone" | "tiktok" | "pin">> = { phone: "phone", tiktok: "tiktok", map: "pin" };

type Props = { contacts: Contacts; message: string; mainClass: string; ghostClass: string; className?: string };

/** First available channel is the primary button (WhatsApp when set); the rest are outlined. */
export function ContactButtons({ contacts, message, mainClass, ghostClass, className }: Props) {
  const links = contactLinks(contacts, message);
  if (!links.length) return <p className="text-sm opacity-80">ຮ້ານຍັງບໍ່ໄດ້ໃສ່ຊ່ອງທາງຕິດຕໍ່</p>;
  return links.map((l, i) => (
    <a
      key={l.kind}
      href={l.href}
      // External links open in a new tab; noopener prevents reverse tabnabbing.
      {...(l.kind !== "phone" && { target: "_blank", rel: "noopener noreferrer" })}
      // lift: same hover rise as product cards and pager buttons (globals.css)
      className={cx("lift flex min-h-12 items-center justify-center gap-2 px-5 font-semibold", i === 0 ? mainClass : ghostClass, className)}
    >
      <Icon name={ICON[l.kind] ?? "chat"} />
      {l.label}
    </a>
  ));
}
