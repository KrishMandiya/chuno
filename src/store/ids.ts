/** The first ID from this time on that is not in use. An ID in a restored file can be anything, so the time alone is not enough. */
export function freeId<P extends string>(prefix: P, at: number, used: string[]): `${P}${number}` {
  let n = at;
  while (used.includes(`${prefix}${n}`)) n++;
  return `${prefix}${n}`;
}
