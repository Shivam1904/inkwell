const DAY = 24 * 60 * 60 * 1000

export function dayGroup(seconds: number, now: Date): string {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const time = seconds * 1000
  if (time >= today) return 'Today'
  if (time >= today - DAY) return 'Yesterday'
  if (time >= today - 6 * DAY) return 'This week'
  if (time >= today - 30 * DAY) return 'This month'
  return 'Older'
}

/** Groups items that are already sorted by date, keeping their order. */
export function groupByDay<T extends { modified: number }>(items: T[], now: Date): { title: string; items: T[] }[] {
  const groups: { title: string; items: T[] }[] = []
  for (const item of items) {
    const title = dayGroup(item.modified, now)
    const last = groups.at(-1)
    if (last?.title === title) last.items.push(item)
    else groups.push({ title, items: [item] })
  }
  return groups
}
