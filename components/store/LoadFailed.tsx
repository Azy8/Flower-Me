"use client";

/** Storefront data could not be loaded (offline, Supabase down…). */
export function LoadFailed() {
  return (
    <main className="grid min-h-dvh place-items-center px-5 text-center">
      <div>
        <h1 className="text-xl font-bold">ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ</h1>
        <p className="mt-2 text-p-muted">ກວດສອບອິນເຕີເນັດ ແລ້ວລອງໃໝ່ອີກຄັ້ງ</p>
        <button type="button" onClick={() => location.reload()} className="mt-4 min-h-11 cursor-pointer rounded-xl border-2 px-5 font-semibold">ລອງໃໝ່</button>
      </div>
    </main>
  );
}
