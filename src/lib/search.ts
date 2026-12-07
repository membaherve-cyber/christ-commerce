/** Lower-case and strip accents/punctuation so "Bijoux dorés" matches "bijoux dores". */
export function normalizeText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Search terms with naive plural stemming ("perruques" → "perruque"). */
export function searchTerms(query: string): string[] {
  return normalizeText(query)
    .split(" ")
    .filter(Boolean)
    .map((term) => (term.length > 3 && /[sx]$/.test(term) ? term.slice(0, -1) : term))
    .slice(0, 8);
}
