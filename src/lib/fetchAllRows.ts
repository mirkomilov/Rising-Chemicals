// Supabase (PostgREST) bitta so'rovda ko'pi bilan 1000 qator qaytaradi —
// undan ko'p bo'lsa, qolganlari jimgina tushib qoladi. Bu yordamchi
// so'rovni 1000 talik bo'laklarda takrorlab, barcha qatorlarni yig'adi.
// `build` har chaqirilganda yangi so'rov qaytarishi kerak (barqaror
// tartib uchun .order() bilan).
const CHUNK = 1000;

type RangeQuery<T> = {
  range: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
};

export async function fetchAllRows<T>(build: () => RangeQuery<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += CHUNK) {
    const { data, error } = await build().range(from, from + CHUNK - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < CHUNK) return rows;
  }
}
