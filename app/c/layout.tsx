import type { Metadata } from "next";

// Cards are private messages: keep them out of search engines and Referer headers.
export const metadata: Metadata = {
  title: { absolute: "💌 ມີຈົດໝາຍມາເຖິງທ່ານ" },
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function CardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
