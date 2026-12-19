/** The only place that talks to the native side. */

export interface HistoryItem {
  path: string
  modified: number
  isPinned: boolean
  isElsewhere: boolean
}
export interface FrequentFolder {
  path: string
  name: string
  isDefault: boolean
}
export interface FolderEntry {
  path: string
  name: string
  isFolder: boolean
}
export interface Library {
  notesFolder: string
  history: HistoryItem[]
  folders: FrequentFolder[]
}
export interface OpenedDocument {
  path: string
  content: string
  version: string
}
export interface SavedDocument {
  version: string
  conflictCopy?: string | null
}
export interface Clip {
  id: string
  preview: string
  lineCount: number
  copiedAt: number
  isPinned: boolean
}
export interface SearchMatch {
  path: string
  line: number
  column: number
  length: number
  preview: string
  previewColumn: number
}
export interface SearchResult {
  matches: SearchMatch[]
  isTruncated: boolean
}
export interface SearchRequest {
  text: string
  isRegex: boolean
  matchCase: boolean
  folder?: string
}
export interface MenuCommand {
  id: string
  title: string
  menu: string
  key?: string
}
export type ClipboardStatus = 'on' | 'paused' | 'needsAccess' | 'blocked'

export interface NativeEvents {
  command: string
  openPath: string
  openFolder: string
  activated: null
  clipsChanged: null
  clipboardStatus: ClipboardStatus
}

interface NativeHandler {
  postMessage(message: { method: string; params: string }): Promise<string>
}
declare global {
  interface Window {
    webkit?: { messageHandlers?: { native?: NativeHandler } }
    inkwell?: {
      receive: (event: keyof NativeEvents, payload: never) => void
      flush: () => Promise<string | null>
    }
  }
}

async function request<T>(method: string, params: object = {}): Promise<T> {
  const native = window.webkit?.messageHandlers?.native
  if (!native) throw new Error('Inkwell has to run inside its Mac app.')
  return JSON.parse(await native.postMessage({ method, params: JSON.stringify(params) })) as T
}

export const bridge = {
  ready: () => request<null>('ready'),
  setMenu: (commands: MenuCommand[]) => request<null>('setMenu', { commands }),
  setTitle: (title: string) => request<null>('setTitle', { title }),
  dragWindow: () => request<null>('dragWindow'),
  zoomWindow: () => request<null>('zoomWindow'),

  library: () => request<Library>('library'),
  session: () => request<string | null>('session'),
  saveSession: (session: string) => request<null>('saveSession', { session }),
  chooseNotesFolder: () => request<string | null>('chooseNotesFolder'),
  setNotesFolder: (path: string) => request<null>('setNotesFolder', { path }),
  chooseToOpen: () => request<null>('chooseToOpen'),

  open: (path: string, isRestore = false) => request<OpenedDocument>('open', { path, isRestore }),
  create: (name: string, content: string) => request<OpenedDocument>('create', { name, content }),
  save: (path: string, content: string, expectedVersion: string) =>
    request<SavedDocument>('save', { path, content, expectedVersion }),
  version: (path: string) => request<string | null>('version', { path }),
  rename: (path: string, name: string, makeUnique = false) =>
    request<string>('rename', { path, name, makeUnique }),
  trash: (path: string) => request<null>('trash', { path }),
  togglePin: (path: string) => request<null>('togglePin', { path }),
  reveal: (path: string) => request<null>('reveal', { path }),

  folderContents: (path: string) => request<FolderEntry[]>('folderContents', { path }),
  visitFolder: (path: string) => request<null>('visitFolder', { path }),
  forgetFolder: (path: string) => request<null>('forgetFolder', { path }),
  quickOpenFiles: () => request<string[]>('quickOpenFiles'),
  search: (query: SearchRequest) => request<SearchResult>('search', query),

  clips: () => request<Clip[]>('clips'),
  clipText: (id: string) => request<string | null>('clipText', { id }),
  copyClip: (id: string) => request<null>('copyClip', { id }),
  removeClip: (id: string) => request<null>('removeClip', { id }),
  togglePinClip: (id: string) => request<null>('togglePinClip', { id }),
  clearClips: () => request<null>('clearClips'),
  copied: (text: string) => request<null>('copied', { text }),
  pauseClipboard: (isPaused: boolean) => request<null>('pauseClipboard', { isPaused }),
  clipboardStatus: () => request<ClipboardStatus>('clipboardStatus'),
  requestClipboardAccess: () => request<null>('requestClipboardAccess'),
}

export function listen(
  handlers: { [E in keyof NativeEvents]: (payload: NativeEvents[E]) => void },
  flush: () => Promise<string | null>,
): void {
  window.inkwell = { receive: (event, payload) => handlers[event]?.(payload), flush }
}
