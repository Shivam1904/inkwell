import { selectNextOccurrence } from '@codemirror/search'
import { EditorSelection, type SelectionRange, type StateCommand } from '@codemirror/state'
import type { Command } from '@codemirror/view'

/** Leaves out the current match and moves on to the next one. */
export const skipOccurrence: Command = (view) => {
  const before = view.state.selection
  if (!selectNextOccurrence(view)) return false
  const after = view.state.selection
  if (after.ranges.length <= before.ranges.length) return true
  const kept = after.ranges.filter((range) => !range.eq(before.main))
  const main = kept.findIndex((range) => range.eq(after.main))
  view.dispatch({ selection: EditorSelection.create(kept, main), scrollIntoView: true })
  return true
}

/** Selects every place the selected text, or the word at the cursor, occurs. */
export const selectAllOccurrences: StateCommand = ({ state, dispatch }) => {
  const { main } = state.selection
  const target = main.empty ? state.wordAt(main.head) : main
  if (!target) return false
  const text = state.sliceDoc(target.from, target.to)
  const content = state.doc.toString()
  const ranges: SelectionRange[] = []
  for (let at = content.indexOf(text); at >= 0; at = content.indexOf(text, at + text.length)) {
    const isWholeWord = !main.empty || matchesWord(state.wordAt(at), at, at + text.length)
    if (isWholeWord) ranges.push(EditorSelection.range(at, at + text.length))
  }
  const mainIndex = ranges.findIndex((range) => range.from === target.from)
  // A selection that overlaps an earlier match is not in the list.
  dispatch(state.update({ selection: EditorSelection.create(ranges, Math.max(0, mainIndex)) }))
  return true
}

const matchesWord = (word: SelectionRange | null, from: number, to: number): boolean =>
  word?.from === from && word.to === to

export const splitIntoLines: StateCommand = ({ state, dispatch }) => {
  const ranges = state.selection.ranges.flatMap((range) => {
    const first = state.doc.lineAt(range.from).number
    const last = state.doc.lineAt(range.to).number
    return Array.from({ length: last - first + 1 }, (_, index) => {
      const line = state.doc.line(first + index)
      return EditorSelection.range(Math.max(range.from, line.from), Math.min(range.to, line.to))
    }).filter((part, index) => index === 0 || index < last - first || !part.empty)
  })
  if (ranges.length === state.selection.ranges.length) return false
  dispatch(state.update({ selection: EditorSelection.create(ranges, ranges.length - 1) }))
  return true
}

export const joinLines: StateCommand = ({ state, dispatch }) => {
  const breaks = new Set<number>()
  for (const range of state.selection.ranges) {
    const first = state.doc.lineAt(range.from).number
    const last = Math.max(first + 1, state.doc.lineAt(range.to).number)
    for (let number = first; number < last && number < state.doc.lines; number++) breaks.add(number)
  }
  if (breaks.size === 0) return false
  const changes = [...breaks].map((number) => {
    const line = state.doc.line(number)
    const next = state.doc.line(number + 1)
    const from = line.from + line.text.trimEnd().length
    const to = next.from + (next.text.length - next.text.trimStart().length)
    const needsSpace = from > line.from && to < next.to
    return { from: Math.max(from, line.from), to, insert: needsSpace ? ' ' : '' }
  })
  dispatch(state.update({ changes, scrollIntoView: true, userEvent: 'input.join' }))
  return true
}

/** Duplicates each selection, or the whole line where nothing is selected. */
export const duplicate: StateCommand = ({ state, dispatch }) => {
  const result = state.changeByRange((range) => {
    if (range.empty) {
      const line = state.doc.lineAt(range.head)
      const insert = state.sliceDoc(line.from, line.to) + state.lineBreak
      return { changes: { from: line.from, insert }, range: EditorSelection.cursor(range.head + line.length + 1) }
    }
    const insert = state.sliceDoc(range.from, range.to)
    const size = range.to - range.from
    return { changes: { from: range.to, insert }, range: EditorSelection.range(range.to, range.to + size) }
  })
  dispatch(state.update(result, { scrollIntoView: true, userEvent: 'input.duplicate' }))
  return true
}

export const changeCase = (convert: (text: string) => string): StateCommand => ({ state, dispatch }) => {
  const result = state.changeByRange((range) => {
    const target = range.empty ? (state.wordAt(range.head) ?? range) : range
    const insert = convert(state.sliceDoc(target.from, target.to))
    return {
      changes: { from: target.from, to: target.to, insert },
      range: range.empty ? range : EditorSelection.range(target.from, target.from + insert.length),
    }
  })
  dispatch(state.update(result, { userEvent: 'input.case' }))
  return true
}

/** Sorts the selected lines, or the whole document when nothing is selected. */
export const sortLines: StateCommand = ({ state, dispatch }) => {
  const { main } = state.selection
  const first = state.doc.lineAt(main.empty ? 0 : main.from)
  let last = state.doc.lineAt(main.empty ? state.doc.length : main.to)
  const endsAtLineStart = !main.empty && main.to === last.from && last.number > first.number
  const isFinalBlank = main.empty && last.length === 0 && last.number > first.number
  if (endsAtLineStart || isFinalBlank) last = state.doc.line(last.number - 1)
  const lines = state.sliceDoc(first.from, last.to).split(state.lineBreak)
  const insert = lines.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join(state.lineBreak)
  dispatch(state.update({ changes: { from: first.from, to: last.to, insert }, userEvent: 'input.sort' }))
  return true
}
