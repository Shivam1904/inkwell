import { closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete'
import {
  addCursorAbove, addCursorBelow, copyLineDown, cursorMatchingBracket, deleteLine, deleteLineBoundaryBackward,
  deleteToLineEnd, historyKeymap, indentLess, indentMore, indentWithTab, insertBlankLine, moveLineDown, moveLineUp,
  redo, redoSelection, selectAll, selectLine, simplifySelection, standardKeymap, toggleBlockComment, toggleComment, undo, undoSelection,
} from '@codemirror/commands'
import { foldCode, unfoldAll, unfoldCode } from '@codemirror/language'
import {
  closeSearchPanel, findNext, findPrevious, getSearchQuery, gotoLine, openSearchPanel, SearchQuery,
  selectNextOccurrence, setSearchQuery,
} from '@codemirror/search'
import type { Command, KeyBinding } from '@codemirror/view'
import {
  changeCase, duplicate, joinLines, selectAllOccurrences, skipOccurrence, sortLines, splitIntoLines,
} from './sublimeCommands'

const searchForSelection: Command = (view) => {
  const { main } = view.state.selection
  const word = main.empty ? view.state.wordAt(main.head) : main
  if (!word) return false
  const current = getSearchQuery(view.state)
  const query = new SearchQuery({
    search: view.state.sliceDoc(word.from, word.to), replace: current.replace, literal: true,
    caseSensitive: current.caseSensitive,
  })
  view.dispatch({ effects: setSearchQuery.of(query) })
  return true
}

const replacePanel: Command = (view) => {
  openSearchPanel(view)
  view.dom.querySelector<HTMLInputElement>('.cm-search [name=replace]')?.focus()
  return true
}

const insertLineBefore: Command = (view) => {
  const line = view.state.doc.lineAt(view.state.selection.main.head)
  view.dispatch({
    changes: { from: line.from, insert: view.state.lineBreak }, selection: { anchor: line.from }, scrollIntoView: true,
    userEvent: 'input',
  })
  return true
}

export interface EditorCommand {
  id: string
  title: string
  menu: 'Edit' | 'Selection' | 'Find' | 'View'
  key?: string
  run: Command
}

/** Sublime Text's Mac shortcuts. These also fill the menu bar and the command palette. */
export const editorCommands: EditorCommand[] = [
  { id: 'undo', title: 'Undo', menu: 'Edit', key: 'Mod-z', run: undo },
  { id: 'redo', title: 'Redo', menu: 'Edit', key: 'Mod-Shift-z', run: redo },
  { id: 'comment', title: 'Toggle Comment', menu: 'Edit', key: 'Mod-/', run: toggleComment },
  { id: 'blockComment', title: 'Toggle Block Comment', menu: 'Edit', key: 'Mod-Alt-/', run: toggleBlockComment },
  { id: 'indent', title: 'Indent', menu: 'Edit', key: 'Mod-]', run: indentMore },
  { id: 'unindent', title: 'Unindent', menu: 'Edit', key: 'Mod-[', run: indentLess },
  { id: 'moveLineUp', title: 'Move Line Up', menu: 'Edit', key: 'Ctrl-Mod-ArrowUp', run: moveLineUp },
  { id: 'moveLineDown', title: 'Move Line Down', menu: 'Edit', key: 'Ctrl-Mod-ArrowDown', run: moveLineDown },
  { id: 'duplicate', title: 'Duplicate Line', menu: 'Edit', key: 'Mod-Shift-d', run: duplicate },
  { id: 'deleteLine', title: 'Delete Line', menu: 'Edit', key: 'Ctrl-Shift-k', run: deleteLine },
  { id: 'joinLines', title: 'Join Lines', menu: 'Edit', key: 'Mod-j', run: joinLines },
  { id: 'lineAfter', title: 'Insert Line After', menu: 'Edit', key: 'Mod-Enter', run: insertBlankLine },
  { id: 'lineBefore', title: 'Insert Line Before', menu: 'Edit', key: 'Mod-Shift-Enter', run: insertLineBefore },
  { id: 'sortLines', title: 'Sort Lines', menu: 'Edit', key: 'F5', run: sortLines },
  { id: 'upperCase', title: 'Upper Case', menu: 'Edit', key: 'Mod-k Mod-u', run: changeCase((s) => s.toUpperCase()) },
  { id: 'lowerCase', title: 'Lower Case', menu: 'Edit', key: 'Mod-k Mod-l', run: changeCase((s) => s.toLowerCase()) },

  { id: 'selectAll', title: 'Select All', menu: 'Selection', key: 'Mod-a', run: selectAll },
  { id: 'selectNext', title: 'Select Next Occurrence', menu: 'Selection', key: 'Mod-d', run: selectNextOccurrence },
  { id: 'skipNext', title: 'Skip Occurrence', menu: 'Selection', key: 'Mod-k Mod-d', run: skipOccurrence },
  { id: 'selectEvery', title: 'Select All Occurrences', menu: 'Selection', key: 'Ctrl-Mod-g', run: selectAllOccurrences },
  { id: 'selectLine', title: 'Select Line', menu: 'Selection', key: 'Mod-l', run: selectLine },
  { id: 'splitLines', title: 'Split into Lines', menu: 'Selection', key: 'Mod-Shift-l', run: splitIntoLines },
  { id: 'cursorAbove', title: 'Add Cursor Above', menu: 'Selection', key: 'Ctrl-Shift-ArrowUp', run: addCursorAbove },
  { id: 'cursorBelow', title: 'Add Cursor Below', menu: 'Selection', key: 'Ctrl-Shift-ArrowDown', run: addCursorBelow },
  { id: 'undoSelection', title: 'Undo Selection', menu: 'Selection', key: 'Mod-u', run: undoSelection },
  { id: 'redoSelection', title: 'Redo Selection', menu: 'Selection', key: 'Mod-Shift-u', run: redoSelection },

  { id: 'find', title: 'Find…', menu: 'Find', key: 'Mod-f', run: openSearchPanel },
  { id: 'replace', title: 'Replace…', menu: 'Find', key: 'Mod-Alt-f', run: replacePanel },
  { id: 'findNext', title: 'Find Next', menu: 'Find', key: 'Mod-g', run: findNext },
  { id: 'findPrevious', title: 'Find Previous', menu: 'Find', key: 'Mod-Shift-g', run: findPrevious },
  { id: 'findSelection', title: 'Use Selection for Find', menu: 'Find', key: 'Mod-e', run: searchForSelection },
  { id: 'gotoLine', title: 'Go to Line…', menu: 'Find', key: 'Ctrl-g', run: gotoLine },
  { id: 'matchingBracket', title: 'Go to Matching Bracket', menu: 'Find', key: 'Ctrl-m', run: cursorMatchingBracket },

  { id: 'fold', title: 'Fold', menu: 'View', key: 'Mod-Alt-[', run: foldCode },
  { id: 'unfold', title: 'Unfold', menu: 'View', key: 'Mod-Alt-]', run: unfoldCode },
  { id: 'unfoldAll', title: 'Unfold All', menu: 'View', key: 'Mod-k Mod-0', run: unfoldAll },
]

export const editorKeymap: KeyBinding[] = [
  // Also on Control, for hands used to Sublime on Windows and Linux.
  { key: 'Ctrl-d', run: selectNextOccurrence, preventDefault: true },
  { key: 'Escape', run: closeSearchPanel, scope: 'editor search-panel' },
  { key: 'Escape', run: simplifySelection },
  { key: 'Mod-k Mod-k', run: deleteToLineEnd },
  { key: 'Mod-k Mod-Backspace', run: deleteLineBoundaryBackward },
  { key: 'Shift-Alt-ArrowDown', run: copyLineDown },
  ...editorCommands.flatMap(({ key, menu, run }) =>
    // The find shortcuts also have to work while typing in the find panel.
    key ? [{ key, run, preventDefault: true, scope: menu === 'Find' ? 'editor search-panel' : 'editor' }] : []),
  ...closeBracketsKeymap,
  ...completionKeymap,
  ...historyKeymap,
  indentWithTab,
  ...standardKeymap,
]
