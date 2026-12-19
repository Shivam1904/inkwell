const MAXIMUM_LENGTH = 60

const pad = (value: number): string => String(value).padStart(2, '0')

/** The name a new document has until its first line is written. */
export function temporaryName(now: Date): string {
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  return `Untitled ${day} ${pad(now.getHours())}.${pad(now.getMinutes())}.md`
}

/** A file name from the first line that has text, or null when there is none. */
export function titleFrom(text: string): string | null {
  const line = text.split(/\r?\n/).find((candidate) => candidate.trim() !== '')
  if (!line) return null
  const title = line
    .replace(/^[\s#>*\-+]+/, '')
    .replace(/[/\\:*?"<>|`]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+/, '')
    .trim()
  if (!title) return null
  if (title.length <= MAXIMUM_LENGTH) return `${title}.md`
  const cut = title.slice(0, MAXIMUM_LENGTH)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), MAXIMUM_LENGTH / 2)).trim()}.md`
}

/** True once the first line with text has been ended with a line break. */
export const isFirstLineFinished = (text: string): boolean => /\S[^\n]*\n/.test(text)
