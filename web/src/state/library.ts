import { createStore } from '../core/store'
import { bridge, type Clip, type ClipboardStatus, type Library } from '../services/bridge'
import { attempt } from './ui'

interface LibraryState extends Library {
  clips: Clip[]
  clipboardStatus: ClipboardStatus
}

export const libraryStore = createStore<LibraryState>({
  notesFolder: '', history: [], folders: [], clips: [], clipboardStatus: 'on',
})

export async function refreshLibrary(): Promise<void> {
  libraryStore.set(await bridge.library())
}

export async function refreshClips(): Promise<void> {
  libraryStore.set({ clips: await bridge.clips() })
}

let pending: ReturnType<typeof setTimeout> | undefined

/** Refreshes soon, once, however often it is called while typing. */
export function refreshLibrarySoon(): void {
  pending ??= setTimeout(() => {
    pending = undefined
    void attempt(refreshLibrary)
  }, 1000)
}

const thenLibrary = (action: () => Promise<unknown>) =>
  attempt(async () => {
    await action()
    await refreshLibrary()
  })

const thenClips = (action: () => Promise<unknown>) =>
  attempt(async () => {
    await action()
    await refreshClips()
  })

export const libraryActions = {
  togglePin: (path: string) => thenLibrary(() => bridge.togglePin(path)),
  forgetFolder: (path: string) => thenLibrary(() => bridge.forgetFolder(path)),
  visitFolder: (path: string) => thenLibrary(() => bridge.visitFolder(path)),
  chooseNotesFolder: () =>
    thenLibrary(async () => {
      const path = await bridge.chooseNotesFolder()
      if (path) await bridge.setNotesFolder(path)
    }),
  copyClip: (id: string) => thenClips(() => bridge.copyClip(id)),
  removeClip: (id: string) => thenClips(() => bridge.removeClip(id)),
  togglePinClip: (id: string) => thenClips(() => bridge.togglePinClip(id)),
  clearClips: () => thenClips(() => bridge.clearClips()),
  recordCopy: (text: string) => thenClips(() => bridge.copied(text)),
  pauseClipboard: (isPaused: boolean) =>
    attempt(async () => {
      await bridge.pauseClipboard(isPaused)
      libraryStore.set({ clipboardStatus: await bridge.clipboardStatus() })
    }),
  allowClipboard: () => attempt(() => bridge.requestClipboardAccess()),
}
