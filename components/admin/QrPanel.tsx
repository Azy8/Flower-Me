"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";

const PRINT_TITLE = "ສະແກນເພື່ອເປີດກາດ";
// The print window doesn't load the site's web fonts, so Lao text uses the fonts installed on the device.
const PRINT_CSS = `
  @page { margin: 0; }
  html, body { margin: 0; }
  body { padding: 18mm 12mm; text-align: center; color: #4A2B45;
    font-family: "Phetsarath OT", "Saysettha OT", "Noto Sans Lao", "Leelawadee UI", "Lao UI", sans-serif; }
  /* No gap under the heading: the QR image already has its own white quiet zone (needed for scanning). */
  h1 { margin: 0; font-size: 22pt; font-weight: 700; line-height: 1.25; }
  img { display: block; width: 80mm; margin: 0 auto; }
`;

/** QR for a card link: download as PNG, print, copy or open the link. */
export function QrPanel({ url, name }: { url: string; name: string }) {
  const [png, setPng] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(url, { width: 1024, margin: 2, errorCorrectionLevel: "M", color: { dark: "#4A2B45", light: "#FFFFFF" } }).then((d) => alive && setPng(d));
    return () => {
      alive = false;
    };
  }, [url]);

  const copy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  // Print only a heading + the QR in a blank window. Built with DOM calls and fixed strings only
  // (no user-supplied HTML is ever written), so nothing can be injected into the print window.
  const print = () => {
    const w = window.open("", "_blank", "width=480,height=600");
    if (!w) return;
    const doc = w.document;
    doc.title = PRINT_TITLE;
    // @page margin 0 = no room for the browser's own header/footer (date, "about:blank", page number).
    // The spacing is put back as padding on the body instead.
    const style = doc.createElement("style");
    style.textContent = PRINT_CSS;
    doc.head.appendChild(style);

    const title = doc.createElement("h1");
    title.textContent = PRINT_TITLE;
    const img = doc.createElement("img");
    img.alt = "QR Code";
    img.onload = () => {
      w.focus();
      w.print();
      w.close();
    };
    img.src = png;
    doc.body.append(title, img);
  };

  const btn = "inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full text-sm font-bold";
  return (
    <div className="panel">
      <h2 className="font-bold">QR Code</h2>
      {png ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={png} alt="QR Code ຂອງກາດ" className="mx-auto w-full max-w-[260px] rounded-xl" />
      ) : (
        <div className="mx-auto aspect-square w-full max-w-[260px] animate-pulse rounded-xl bg-adm-soft" />
      )}
      <div className="flex gap-2">
        <a href={png || undefined} download={`qr-${name}.png`} className={`${btn} bg-adm text-white`}><Icon name="download" size={16} />ໂຫຼດ QR (PNG)</a>
        <button type="button" onClick={print} disabled={!png} className={`${btn} border-2 border-adm bg-white text-adm`}><Icon name="printer" size={16} />ພິມ QR</button>
      </div>
      <div className="flex gap-2">
        <label className="sr-only" htmlFor="card-link">ລິ້ງກາດ</label>
        <input id="card-link" readOnly value={url} onFocus={(e) => e.target.select()} className="field min-h-10 min-w-0 flex-1 text-xs" />
        <button type="button" onClick={copy} className="min-h-10 cursor-pointer rounded-xl border border-adm-line bg-white px-3 text-xs font-bold text-adm">{copied ? "ສຳເນົາແລ້ວ ✓" : "ສຳເນົາ"}</button>
      </div>
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-1 text-sm font-semibold text-adm">ເປີດເບິ່ງຕົວຢ່າງ <Icon name="external" size={14} /></a>
    </div>
  );
}
