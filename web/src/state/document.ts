import type { EditorState, StateEffect, Text } from '@codemirror/state'
import { isFirstLineFinished, temporaryName, titleFrom } from '../core/titles'
import { fileName } from '../core/paths'
import { bridge } from '../services/bridge'

/** One open document. Disk operations run one after another, so a rename never overtakes a save. */
export class OpenDocument {
  static nextId = 1
  readonly id = OpenDocument.nextId++
  state: EditorState
  scroll: StateEffect<unknown> | null = null
  languageName = 'Plain Text'
  path: string | null
  version: string
  separator: string
  problem: string | null = null
  /** New documents take their name from the first line until they have one. */
  needsTitle: boolean
  savedText: Text
  private queue: Promise<unknown> = Promise.resolve()

  constructor(state: EditorState, opened: { path: string; version: string; separator: string } | null) {
    this.state = state
    this.savedText = state.doc
    this.path = opened?.path ?? null
    this.version = opened?.version ?? ''
    this.separator = opened?.separator ?? '\n'
    this.needsTitle = opened === null
  }

  get name(): string {
    return this.path ? fileName(this.path) : 'Untitled'
  }

  get isDirty(): boolean {
    return !this.state.doc.eq(this.savedText)
  }

  exclusively<T>(action: () => Promise<T>): Promise<T> {
    const result = this.queue.then(action)
    this.queue = result.catch(() => undefined)
    return result
  }

  /**
   * Saves until nothing is pending. With `isLeaving`, a new document gets its title even when its first line is
   * unfinished. Returns the path of a kept copy when someone else had changed the file.
   */
  persist(isLeaving: boolean): Promise<string | null> {
    return this.exclusively(async () => {
      let conflictCopy: string | null = null
      while (this.isDirty) {
        const text = this.state.doc
        const content = text.sliceString(0, text.length, this.separator)
        if (this.path === null) {
          if (content.trim() === '') return null
          const created = await bridge.create(temporaryName(new Date()), content)
          this.path = created.path
          this.version = created.version
        } else {
          const saved = await bridge.save(this.path, content, this.version)
          this.version = saved.version
          conflictCopy = saved.conflictCopy ?? conflictCopy
        }
        this.savedText = text
      }
      await this.takeTitle(isLeaving)
      return conflictCopy
    })
  }

  rename(name: string): Promise<void> {
    return this.exclusively(async () => {
      if (this.path) this.path = await bridge.rename(this.path, name)
      this.needsTitle = false
    })
  }

  private async takeTitle(isLeaving: boolean): Promise<void> {
    if (!this.needsTitle || !this.path) return
    const start = this.state.doc.sliceString(0, 2000)
    if (!isLeaving && !isFirstLineFinished(start)) return
    const title = titleFrom(start)
    if (!title) return
    this.needsTitle = false
    this.path = await bridge.rename(this.path, title, true)
  }
}
