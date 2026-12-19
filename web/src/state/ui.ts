import { createStore } from '../core/store'

export type PaletteMode = 'files' | 'commands' | 'search' | 'clips'
export type SectionId = 'pinned' | 'history' | 'folders' | 'clipboard'

export interface UiState {
  palette: { mode: PaletteMode; folder?: string } | null
  isSidebarHidden: boolean
  sidebarWidth: number
  editorSize: number
  collapsed: SectionId[]
  expandedFolder: string | null
  notice: { id: number; text: string; isProblem: boolean } | null
}

export const uiStore = createStore<UiState>({
  palette: null, isSidebarHidden: false, sidebarWidth: 272, editorSize: 14, collapsed: [], expandedFolder: null,
  notice: null,
})

let noticeCount = 0

export function notify(text: string, isProblem = false): void {
  noticeCount += 1
  uiStore.set({ notice: { id: noticeCount, text, isProblem } })
}

export const describe = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** Runs something the user asked for and shows what went wrong, if anything. */
export async function attempt(action: () => Promise<unknown>): Promise<void> {
  try {
    await action()
  } catch (error) {
    notify(describe(error), true)
  }
}
