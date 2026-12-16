// Cache singkat untuk respons /api/public/queue.
//
// Tujuannya: puluhan HP yang membuka halaman antrean melakukan polling tiap 4–5 detik.
// Tanpa cache, tiap HP menembak database Neon sendiri-sendiri. Dengan memo 2 detik,
// satu query melayani banyak klien tanpa terasa lambat di layar.
//
// Setiap aksi yang mengubah data antrean wajib memanggil clearQueueMemo() supaya
// operator wali kelas langsung melihat perubahan, bukan menunggu cache kedaluwarsa.

const MEMO_MS = 2000;

type Memo = { at: number; body: unknown };

const globalForQueue = globalThis as unknown as { queueMemo?: Memo };

export function readQueueMemo(): unknown | null {
  const memo = globalForQueue.queueMemo;
  if (!memo) return null;
  if (Date.now() - memo.at >= MEMO_MS) return null;
  return memo.body;
}

export function writeQueueMemo(body: unknown) {
  globalForQueue.queueMemo = { at: Date.now(), body };
}

export function clearQueueMemo() {
  globalForQueue.queueMemo = undefined;
}
