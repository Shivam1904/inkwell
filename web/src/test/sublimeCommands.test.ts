import { EditorSelection, EditorState, type StateCommand } from '@codemirror/state'
import { EditorView, runScopeHandlers } from '@codemirror/view'
import { describe, expect, it } from 'vitest'
import { createEditorState } from '../editor/setup'
import {
  changeCase, duplicate, joinLines, selectAllOccurrences, sortLines, splitIntoLines,
} from '../editor/sublimeCommands'

const open = (text: string, from = 0, to = from): EditorState =>
  createEditorState(text).update({ selection: EditorSelection.range(from, to) }).state

function run(command: StateCommand, state: EditorState): EditorState {
  let result = state
  command({ state, dispatch: (transaction) => { result = transaction.state } })
  return result
}
const selected = (state: EditorState) => state.selection.ranges.map(({ from, to }) => state.sliceDoc(from, to))

const keyCodes: Record<string, number> = { d: 68, k: 75 }
function press(view: EditorView, key: string, modifiers: KeyboardEventInit): void {
  runScopeHandlers(view, new KeyboardEvent('keydown', { key, keyCode: keyCodes[key], ...modifiers }), 'editor')
}

describe('select next occurrence', () => {
  it('works with Control-D and lets every selection be typed over', () => {
    const view = new EditorView({ state: open('cat dog cat catalog cat', 1) })
    for (let count = 0; count < 3; count++) press(view, 'd', { ctrlKey: true })
    expect(selected(view.state)).toEqual(['cat', 'cat', 'cat'])
    view.dispatch(view.state.replaceSelection('fox'))
    expect(view.state.doc.toString()).toBe('fox dog fox catalog fox')
  })
})

describe('Sublime commands', () => {
  it('selects all occurrences of the word at the cursor, whole words only', () => {
    expect(selected(run(selectAllOccurrences, open('cat catalog cat', 1)))).toEqual(['cat', 'cat'])
  })
  it('selects all occurrences of selected text anywhere', () => {
    expect(selected(run(selectAllOccurrences, open('cat catalog cat', 0, 3)))).toHaveLength(3)
  })
  it('splits a selection into lines', () => {
    expect(selected(run(splitIntoLines, open('one\ntwo\nthree', 1, 10)))).toEqual(['ne', 'two', 'th'])
    expect(selected(run(splitIntoLines, open('one\ntwo\n', 0, 8)))).toEqual(['one', 'two'])
  })
  it('joins lines with a single space', () => {
    expect(run(joinLines, open('one  \n   two\nthree')).doc.toString()).toBe('one two\nthree')
    expect(run(joinLines, open('one\ntwo\nthree', 0, 13)).doc.toString()).toBe('one two three')
  })
  it('duplicates a line or a selection', () => {
    expect(run(duplicate, open('a\nb', 0)).doc.toString()).toBe('a\na\nb')
    expect(run(duplicate, open('abc', 0, 2)).doc.toString()).toBe('ababc')
  })
  it('changes case of the word at the cursor', () => {
    expect(run(changeCase((text) => text.toUpperCase()), open('one two', 5)).doc.toString()).toBe('one TWO')
  })
  it('sorts lines and leaves the final line break alone', () => {
    expect(run(sortLines, open('b\na\n10\n9\n')).doc.toString()).toBe('9\n10\na\nb\n')
    expect(run(sortLines, open('c\nb\na', 0, 3)).doc.toString()).toBe('b\nc\na')
  })
})
