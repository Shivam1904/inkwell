import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import type { Extension } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { tags } from '@lezer/highlight'

const chrome = EditorView.theme(
  {
    '&': { height: '100%', color: 'var(--text)', backgroundColor: 'var(--surface-editor)', fontSize: 'var(--editor-size)' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: 'var(--font-code)', lineHeight: '1.55' },
    '.cm-content': { padding: 'var(--space-2) 0 40vh', caretColor: 'var(--accent)' },
    '.cm-line': { padding: '0 var(--space-4) 0 var(--space-2)' },
    '.cm-cursor': { borderLeftColor: 'var(--accent)', borderLeftWidth: '2px' },
    '.cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': {
      backgroundColor: 'var(--selection)',
    },
    // See-through, because the selection is drawn underneath it.
    '.cm-activeLine': { backgroundColor: 'var(--line-current)' },
    '.cm-gutters': { backgroundColor: 'var(--surface-editor)', color: 'var(--text-faint)', border: 'none' },
    '.cm-activeLineGutter': { backgroundColor: 'var(--line-current)', color: 'var(--text)' },
    '.cm-lineNumbers .cm-gutterElement': { minWidth: '3.5ch', paddingLeft: 'var(--space-3)' },
    '.cm-foldGutter .cm-gutterElement': { color: 'var(--text-faint)', cursor: 'pointer' },
    '.cm-foldPlaceholder': { background: 'var(--surface-raised)', border: 'none', color: 'var(--text-muted)' },
    '.cm-selectionMatch': { backgroundColor: 'transparent', outline: '1px solid var(--text-faint)' },
    '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
      backgroundColor: 'transparent', borderBottom: '2px solid var(--accent)',
    },
    '.cm-searchMatch': { backgroundColor: 'transparent', outline: '1px solid var(--accent)' },
    '.cm-searchMatch-selected': { backgroundColor: 'var(--match)' },
    '.cm-tooltip': {
      backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
    },
    '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--selection)', color: 'var(--text)' },
  },
  { dark: true },
)

const syntax = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword, tags.modifier], color: 'var(--syntax-keyword)' },
  { tag: [tags.string, tags.special(tags.string), tags.regexp], color: 'var(--syntax-string)' },
  { tag: [tags.number, tags.bool, tags.null, tags.atom, tags.escape], color: 'var(--syntax-number)' },
  { tag: [tags.comment, tags.meta], color: 'var(--syntax-comment)', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: 'var(--syntax-function)' },
  { tag: [tags.typeName, tags.className, tags.namespace], color: 'var(--syntax-type)' },
  { tag: [tags.tagName, tags.self, tags.definitionKeyword], color: 'var(--syntax-tag)' },
  { tag: [tags.propertyName, tags.attributeName], color: 'var(--syntax-property)' },
  { tag: [tags.operator, tags.punctuation, tags.bracket], color: 'var(--text-muted)' },
  { tag: tags.heading, color: 'var(--syntax-heading)', fontWeight: '700' },
  { tag: [tags.link, tags.url], color: 'var(--syntax-function)', textDecoration: 'underline' },
  { tag: tags.strong, fontWeight: '700' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: tags.monospace, color: 'var(--syntax-string)' },
  { tag: tags.invalid, color: 'var(--danger)' },
])

export const editorTheme: Extension = [chrome, syntaxHighlighting(syntax)]
