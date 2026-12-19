import { EditorSelection, type EditorState, Transaction } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { fileName } from '../core/paths'
import { createStore } from '../core/store'
import { createEditorState, fromDisk, languageSlot, loadLanguage } from '../editor/setup'
import { bridge } from '../services/bridge'
import { OpenDocument } from './document'
import { refreshLibrary, refreshLibrarySoon } from './library'
import { attempt, describe, notify } from './ui'

const SAVE_DELAY = 400
const RETRY_DELAY = 5000

export interface Tab {
  id: number
  name: string
  path: string | null
  isDirty: boolean
  problem: string | null
}
interface WorkspaceState {
  tabs: Tab[]
  activeId: number | null
  cursor: { line: number; column: number; selections: number; selected: number }
  languageName: string
}
export interface SavedTab {
  path: string
  cursor: number
}

export const workspaceStore = createStore<WorkspaceState>({
  tabs: [], activeId: null, cursor: { line: 1, column: 1, selections: 1, selected: 0 }, languageName: '',
})

/** Owns the open documents and the single editor view that shows the active one. */
export class Workspace {
  view: EditorView | null = null
  private documents: OpenDocument[] = []
  private timers = new Map<number, ReturnType<typeof setTimeout>>()
  private closedPaths: string[] = []
  private opening = new Map<string, Promise<OpenDocument>>()

  get active(): OpenDocument | null {
    return this.documents.find(({ id }) => id === workspaceStore.get().activeId) ?? null
  }

  mount(parent: HTMLElement): () => void {
    const view = new EditorView({
      parent, state: this.active?.state ?? createEditorState(''),
      dispatchTransactions: (transactions, target) => this.apply(transactions, target),
    })
    this.view = view
    return () => {
      view.destroy()
      this.view = null
    }
  }

  // MARK: Opening and closing

  newDocument(text = ''): void {
    const blank = this.documents.find((document) => document.path === null && document.state.doc.length === 0)
    const document = blank ?? this.add(new OpenDocument(createEditorState(''), null))
    void this.useLanguage(document, 'untitled.md')
    this.activate(document.id)
    if (text) this.insert(text)
  }

  async open(path: string, options: { isRestore?: boolean; cursor?: number } = {}): Promise<OpenDocument> {
    const existing = this.documents.find((document) => document.path === path)
    // Two quick clicks must not open the same file twice, since each copy would save over the other.
    const loading = existing ? Promise.resolve(existing) : (this.opening.get(path) ?? this.load(path, options))
    this.opening.set(path, loading)
    try {
      const document = await loading
      if (!options.isRestore) {
        this.activate(document.id)
        refreshLibrarySoon()
      }
      return document
    } finally {
      this.opening.delete(path)
    }
  }

  private async load(path: string, { isRestore, cursor = 0 }: { isRestore?: boolean; cursor?: number }) {
    const opened = await bridge.open(path, isRestore)
    const separator = opened.content.includes('\r\n') ? '\r\n' : '\n'
    let state = createEditorState(opened.content)
    state = state.update({ selection: { anchor: Math.min(cursor, state.doc.length) } }).state
    const document = this.add(new OpenDocument(state, { path, version: opened.version, separator }))
    void this.useLanguage(document, document.name)
    return document
  }

  async openAt(path: string, line: number, column = 0, length = 0): Promise<void> {
    await this.open(path)
    if (!this.view) return
    const target = this.view.state.doc.line(Math.max(1, Math.min(line, this.view.state.doc.lines)))
    const from = Math.min(target.from + column, target.to)
    const selection = EditorSelection.range(from, Math.min(from + length, target.to))
    this.view.dispatch({ selection, effects: EditorView.scrollIntoView(selection, { y: 'center' }) })
    this.view.focus()
  }

  activate(id: number): void {
    const next = this.documents.find((document) => document.id === id)
    if (!next) return
    const current = this.active
    if (current && current !== next) {
      current.scroll = this.view?.scrollSnapshot() ?? null
      void this.persist(current, true)
    }
    workspaceStore.set({ activeId: id, languageName: next.languageName })
    if (current !== next || this.view?.state !== next.state) {
      this.view?.setState(next.state)
      if (next.scroll) this.view?.dispatch({ effects: next.scroll })
    }
    this.publish()
    // The first click of a double-click opens the file, which must not end the rename the second one starts.
    if (!document.activeElement?.matches('.rename-field')) this.view?.focus()
  }

  activateBy(offset: number): void {
    const index = this.documents.findIndex(({ id }) => id === workspaceStore.get().activeId)
    const next = this.documents.at((index + offset) % Math.max(1, this.documents.length))
    if (next) this.activate(next.id)
  }

  activateAt(index: number): void {
    const document = this.documents[index]
    if (document) this.activate(document.id)
  }

  /** Closes a tab once its text is safely on disk. The tab stays open if saving fails. */
  async close(id: number): Promise<void> {
    const document = this.documents.find((candidate) => candidate.id === id)
    if (!document || !(await this.persist(document, true))) return
    if (document.path) this.closedPaths.push(document.path)
    this.remove(document)
  }

  async reopenClosed(): Promise<void> {
    const path = this.closedPaths.pop()
    if (path) await this.open(path)
  }

  private add(document: OpenDocument): OpenDocument {
    this.documents.push(document)
    this.publish()
    return document
  }

  private remove(document: OpenDocument): void {
    clearTimeout(this.timers.get(document.id))
    this.timers.delete(document.id)
    const index = this.documents.indexOf(document)
    if (index < 0) return
    this.documents.splice(index, 1)
    if (workspaceStore.get().activeId !== document.id) return this.publish()
    const neighbour = this.documents[Math.min(index, this.documents.length - 1)]
    workspaceStore.set({ activeId: null })
    if (neighbour) this.activate(neighbour.id)
    else this.newDocument()
  }

  // MARK: Editing and saving

  private apply(transactions: readonly Transaction[], view: EditorView): void {
    view.update(transactions)
    const document = this.active
    if (!document) return
    document.state = view.state
    const isEdit = transactions.some((each) => each.docChanged && !each.annotation(fromDisk))
    if (isEdit) this.saveSoon(document, SAVE_DELAY)
    this.publish()
  }

  private saveSoon(document: OpenDocument, delay: number): void {
    clearTimeout(this.timers.get(document.id))
    this.timers.set(document.id, setTimeout(() => void this.persist(document, false), delay))
  }

  /** Returns whether everything in the document is now on disk. */
  private async persist(document: OpenDocument, isLeaving: boolean): Promise<boolean> {
    clearTimeout(this.timers.get(document.id))
    const { path, version } = document
    try {
      const conflictCopy = await document.persist(isLeaving)
      document.problem = null
      if (conflictCopy) notify(`This file was also changed elsewhere. That version is kept as “${fileName(conflictCopy)}”.`)
      if (document.path !== path || document.version !== version) refreshLibrarySoon()
      return true
    } catch (error) {
      document.problem = describe(error)
      if (this.documents.includes(document)) this.saveSoon(document, RETRY_DELAY)
      return false
    } finally {
      this.publish()
    }
  }

  /** Saves everything. Returns an explanation when something could not be saved. */
  async flush(): Promise<string | null> {
    const results = await Promise.all(this.documents.map((document) => this.persist(document, true)))
    const failed = this.documents.filter((_, index) => results[index] === false)
    return failed.length ? failed.map(({ name, problem }) => `${name}: ${problem}`).join('\n') : null
  }

  /** Picks up edits made in other apps, for documents without unsaved changes. */
  async reloadChanged(): Promise<void> {
    await Promise.all(this.documents.map((document) => document.exclusively(() => this.reload(document))))
  }

  private async reload(document: OpenDocument): Promise<void> {
    if (!document.path || document.isDirty) return
    const version = await bridge.version(document.path)
    if (version === null || version === document.version) return
    const opened = await bridge.open(document.path, true)
    if (document.isDirty) return
    const change = {
      changes: { from: 0, to: document.state.doc.length, insert: document.state.toText(opened.content) },
      selection: { anchor: Math.min(document.state.selection.main.head, opened.content.replaceAll('\r\n', '\n').length) },
      annotations: fromDisk.of(true),
    }
    if (document === this.active && this.view) this.view.dispatch(change)
    else document.state = document.state.update(change).state
    document.savedText = document.state.doc
    document.version = opened.version
    document.separator = opened.content.includes('\r\n') ? '\r\n' : '\n'
    this.publish()
  }

  insert(text: string): void {
    if (!this.view) return
    this.view.dispatch(this.view.state.replaceSelection(text), { scrollIntoView: true, userEvent: 'input.paste' })
    this.view.focus()
  }

  // MARK: File actions

  async rename(path: string, name: string): Promise<void> {
    const document = this.documents.find((candidate) => candidate.path === path)
    if (document) {
      await document.rename(name)
      void this.useLanguage(document, document.name)
    } else {
      await bridge.rename(path, name)
    }
    this.publish()
    await refreshLibrary()
  }

  async trash(path: string): Promise<void> {
    const document = this.documents.find((candidate) => candidate.path === path)
    if (document) {
      if (!(await this.persist(document, false))) throw new Error(document.problem ?? 'The file could not be saved.')
      await document.exclusively(() => bridge.trash(document.path ?? path))
      this.remove(document)
    } else {
      await bridge.trash(path)
    }
    notify('Moved to the Trash.')
    await refreshLibrary()
  }

  savedTabs(): { tabs: SavedTab[]; active: string | null } {
    const tabs = this.documents.flatMap(({ path, state }) => (path ? [{ path, cursor: state.selection.main.head }] : []))
    return { tabs, active: this.active?.path ?? null }
  }

  private async useLanguage(document: OpenDocument, name: string): Promise<void> {
    await attempt(async () => {
      const language = await loadLanguage(name)
      const effects = languageSlot.reconfigure(language.support)
      document.languageName = language.name
      if (document === this.active && this.view) this.view.dispatch({ effects })
      else document.state = document.state.update({ effects }).state
      if (document === this.active) workspaceStore.set({ languageName: language.name })
    })
  }

  private publish(): void {
    const tabs = this.documents.map(({ id, name, path, isDirty, problem }) => ({ id, name, path, isDirty, problem }))
    const previous = workspaceStore.get()
    const isSame = JSON.stringify(tabs) === JSON.stringify(previous.tabs)
    const cursor = this.active ? describeCursor(this.active.state) : previous.cursor
    workspaceStore.set({ tabs: isSame ? previous.tabs : tabs, cursor })
  }
}

function describeCursor(state: EditorState): WorkspaceState['cursor'] {
  const { main, ranges } = state.selection
  const line = state.doc.lineAt(main.head)
  return {
    line: line.number, column: main.head - line.from + 1, selections: ranges.length,
    selected: ranges.reduce((total, range) => total + range.to - range.from, 0),
  }
}

export const workspace = new Workspace()
