import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, DM_Serif_Display, Fraunces, Inter, Phetsarath, Playfair_Display } from "next/font/google";
import "./globals.css";

// Body fonts are preloaded; theme heading fonts load only when a theme uses them.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
// Lao text (body + headings): Phetsarath (Google Fonts build of Phetsarath OT). Only 400/700 exist:
// medium/semibold (500/600) render with the nearest weight. Latin letters keep Inter / the theme font.
// Next.js has no metric overrides for Phetsarath, so disable the auto-generated fallback (silences
// "Failed to find font override values") and name system Lao fonts as the fallback instead.
const lao = Phetsarath({
  variable: "--font-lao",
  subsets: ["lao"],
  weight: ["400", "700"],
  adjustFontFallback: false,
  fallback: ["Phetsarath OT", "Saysettha OT", "Noto Sans Lao", "Leelawadee UI", "sans-serif"],
});
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], weight: ["500", "700"], preload: false });
const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin"], weight: ["500", "700"], preload: false });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: ["500", "700"], preload: false });
const dmSerif = DM_Serif_Display({ variable: "--font-dmserif", subsets: ["latin"], weight: "400", preload: false });

const fontVars = [inter, lao, playfair, cormorant, fraunces, dmSerif].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: "ຮ້ານດອກໄມ້",
  description: "ເບິ່ງແບບຊໍ່ດອກໄມ້ ກະຕ່າ ແລະ ພວງມາລາຂອງຮ້ານ ແລ້ວທັກຮ້ານເພື່ອສັ່ງໄດ້ເລີຍ",
  // Default tab icon. Declared here (not app/favicon.ico) so a shop logo in app/s/[slug]/layout.tsx replaces it.
  icons: { icon: "/favicon.ico", apple: "/icons/apple-touch-icon.png" },
  // iPhone "Add to Home Screen": opens full screen with this name under the icon (see app/manifest.ts).
  appleWebApp: { capable: true, title: "Whose Flower", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#c23659", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-scroll-behavior: Next.js turns smooth scrolling off during route changes (instant page jumps),
    // while #anchor links and "back to top" still glide.
    <html lang="lo" className={`${fontVars} h-full`} data-scroll-behavior="smooth">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
