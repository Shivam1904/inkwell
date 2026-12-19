import { autocompletion, closeBrackets, completeAnyWord } from '@codemirror/autocomplete'
import { history } from '@codemirror/commands'
import { markdown } from '@codemirror/lang-markdown'
import {
  bracketMatching, codeFolding, foldGutter, indentOnInput, indentUnit, LanguageDescription,
} from '@codemirror/language'
import { languages } from '@codemirror/language-data'
import { highlightSelectionMatches, search } from '@codemirror/search'
import { Annotation, Compartment, EditorState, type Extension } from '@codemirror/state'
import {
  crosshairCursor, drawSelection, dropCursor, EditorView, highlightActiveLine, highlightActiveLineGutter,
  highlightSpecialChars, keymap, lineNumbers, rectangularSelection,
} from '@codemirror/view'
import { editorKeymap } from './keymap'
import { editorTheme } from './theme'

/** Marks text that came from disk, so it is not saved back. */
export const fromDisk = Annotation.define<boolean>()
export const languageSlot = new Compartment()

const extensions: Extension = [
  lineNumbers(),
  foldGutter(),
  codeFolding(),
  highlightSpecialChars(),
  history(),
  drawSelection(),
  dropCursor(),
  EditorState.allowMultipleSelections.of(true),
  EditorState.tabSize.of(4),
  indentUnit.of('    '),
  indentOnInput(),
  bracketMatching(),
  closeBrackets(),
  autocompletion(),
  EditorState.languageData.of(() => [{ autocomplete: completeAnyWord }]),
  rectangularSelection(),
  crosshairCursor(),
  highlightActiveLine(),
  highlightActiveLineGutter(),
  highlightSelectionMatches({ highlightWordAroundCursor: false }),
  search({ top: true }),
  EditorView.lineWrapping,
  keymap.of(editorKeymap),
  editorTheme,
]

export function createEditorState(text: string): EditorState {
  return EditorState.create({ doc: text, extensions: [languageSlot.of([]), extensions] })
}

export interface LoadedLanguage {
  name: string
  support: Extension
}

export async function loadLanguage(fileName: string): Promise<LoadedLanguage> {
  if (/\.(md|markdown)$/i.test(fileName)) {
    return { name: 'Markdown', support: markdown({ codeLanguages: languages }) }
  }
  const description = LanguageDescription.matchFilename(languages, fileName)
  if (!description) return { name: 'Plain Text', support: [] }
  return { name: description.name, support: await description.load() }
}
