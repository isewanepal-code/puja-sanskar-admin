// Every page of a paged list, up to a size a printer can take.
const PAGE = 100;
const MOST_PAGES = 50;

export async function allPages<P extends { meta?: { totalPages: number } }, R>(
  fetchPage: (page: number, limit: number) => Promise<P>,
  rows: (data: P) => R[],
): Promise<{ first: P; rows: R[]; cut: boolean }> {
  const first = await fetchPage(1, PAGE);
  const pages = first.meta?.totalPages ?? 1;
  const all = [...rows(first)];
  // One at a time, so a long list does not run into the API's request limit.
  for (let page = 2; page <= Math.min(pages, MOST_PAGES); page += 1) {
    all.push(...rows(await fetchPage(page, PAGE)));
  }
  return { first, rows: all, cut: pages > MOST_PAGES };
}
