import { describe, expect, it } from 'vitest'
import { groupByDay } from '../core/dates'
import { fuzzyFilter, fuzzyScore } from '../core/fuzzy'
import { displayKey, matchesKey } from '../core/keys'
import { isFirstLineFinished, temporaryName, titleFrom } from '../core/titles'

describe('titles', () => {
  it('uses the first line with text, without Markdown marks or unsafe characters', () => {
    expect(titleFrom('\n\n## Trip: Rome/Paris\nmore')).toBe('Trip Rome Paris.md')
    expect(titleFrom('- [ ] call')).toBe('[ ] call.md')
    expect(titleFrom('../../etc')).toBe('etc.md')
    expect(titleFrom('  \n ')).toBeNull()
    expect(titleFrom('###')).toBeNull()
  })
  it('cuts long lines between words', () => {
    const title = titleFrom('word '.repeat(40)) ?? ''
    expect(title.length).toBeLessThanOrEqual(63)
    expect(title).toMatch(/word\.md$/)
  })
  it('knows when the first line is finished', () => {
    expect(isFirstLineFinished('\n\nhalf a li')).toBe(false)
    expect(isFirstLineFinished('\nwhole line\n')).toBe(true)
  })
  it('names untitled documents by date', () => {
    expect(temporaryName(new Date(2026, 0, 5, 9, 7))).toBe('Untitled 2026-01-05 09.07.md')
  })
})

describe('fuzzy matching', () => {
  it('matches letters in order and rejects the rest', () => {
    expect(fuzzyScore('wsp', 'state/workspace.ts')).not.toBeNull()
    expect(fuzzyScore('zzz', 'state/workspace.ts')).toBeNull()
  })
  it('prefers whole matches in the file name over letters spread across folders', () => {
    const files = ['/a/plans/archive/nope.md', '/p/l/a/n.md', '/notes/plan.md']
    expect(fuzzyFilter('plan', files, (file) => file, 10)[0]).toBe('/notes/plan.md')
  })
})

it('groups documents by day', () => {
  const now = new Date(2026, 11, 18, 12)
  const daysAgo = (days: number) => ({ modified: now.getTime() / 1000 - days * 86_400 })
  const groups = groupByDay([0, 0.2, 1, 4, 20, 90].map(daysAgo), now)
  expect(groups.map(({ title }) => title)).toEqual(['Today', 'Yesterday', 'This week', 'This month', 'Older'])
})

describe('shortcuts', () => {
  const press = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init)
  it('needs exactly the listed modifiers', () => {
    expect(matchesKey('Mod-Shift-f', press({ key: 'f', metaKey: true, shiftKey: true }))).toBe(true)
    expect(matchesKey('Mod-f', press({ key: 'f', metaKey: true, shiftKey: true }))).toBe(false)
    expect(matchesKey('Mod-Alt-v', press({ key: '√', code: 'KeyV', metaKey: true, altKey: true }))).toBe(true)
    expect(matchesKey('Mod--', press({ key: '-', metaKey: true }))).toBe(true)
  })
  it('writes shortcuts the Mac way', () => {
    expect(displayKey('Mod-k Mod-b')).toBe('⌘K ⌘B')
    expect(displayKey('Mod-Shift-f')).toBe('⇧⌘F')
    expect(displayKey('Mod--')).toBe('⌘-')
  })
})
