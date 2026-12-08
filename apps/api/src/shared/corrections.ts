/**
 * Everything that replaced an entry, directly or through later corrections. A correction made on a phone
 * that had not heard of the others still names the first entry; accepting it must replace whatever
 * counts now, not only what it names.
 */
export async function replacementsOf(
  first: string,
  correcting: (ids: string[]) => Promise<{ id: string }[]>,
): Promise<string[]> {
  const seen = new Set([first]);
  let ids = [first];
  while (ids.length) {
    ids = (await correcting(ids)).map((row) => row.id).filter((id) => !seen.has(id));
    for (const id of ids) seen.add(id);
  }
  seen.delete(first);
  return [...seen];
}
