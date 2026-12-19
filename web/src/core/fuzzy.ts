/** Scores how well `query` matches `text` as a subsequence. Null means no match; higher is better. */
export function fuzzyScore(query: string, text: string): number | null {
  const needle = query.toLowerCase().replace(/\s+/g, '')
  const haystack = text.toLowerCase()
  if (!needle) return 0
  const nameStart = text.lastIndexOf('/') + 1
  // Prefer a match inside the file name over one spread across the folders.
  return scoreFrom(needle, haystack, text, nameStart, 20) ?? scoreFrom(needle, haystack, text, 0, 0)
}

function scoreFrom(needle: string, haystack: string, text: string, start: number, bonus: number): number | null {
  let score = bonus
  let from = start
  let previous = -2
  const together = haystack.indexOf(needle, start)
  if (together >= 0) score += 30 + (together === start ? 15 : 0)
  for (const letter of needle) {
    const index = together >= 0 ? together + (previous < 0 ? 0 : previous - together + 1) : haystack.indexOf(letter, from)
    if (index < 0) return null
    const before = text[index - 1]
    if (index === previous + 1) score += 6
    if (index === 0 || (before && /[/\s._-]/.test(before))) score += 8
    else if (/[a-z]/.test(before ?? '') && /[A-Z]/.test(text[index] ?? '')) score += 6
    previous = index
    from = index + 1
  }
  return score - (haystack.length - start) * 0.05
}

export function fuzzyFilter<T>(query: string, items: T[], textOf: (item: T) => string, limit: number): T[] {
  if (!query.trim()) return items.slice(0, limit)
  return items
    .map((item) => ({ item, score: fuzzyScore(query, textOf(item)) }))
    .filter((entry): entry is { item: T; score: number } => entry.score !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item)
}
