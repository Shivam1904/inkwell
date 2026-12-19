import { displayKey } from '../core/keys'
import { bridge, listen } from '../services/bridge'
import { handleShortcuts, menuCommands, runCommand } from './commands'
import { libraryActions, libraryStore, refreshClips, refreshLibrary } from './library'
import { attempt, type UiState, uiStore } from './ui'
import { type SavedTab, workspace, workspaceStore } from './workspace'

type Layout = Pick<UiState, 'isSidebarHidden' | 'sidebarWidth' | 'editorSize' | 'collapsed'>
interface Session {
  tabs: SavedTab[]
  active: string | null
  layout: Layout
}

let lastSession = ''

function currentSession(): string {
  const { isSidebarHidden, sidebarWidth, editorSize, collapsed } = uiStore.get()
  const session: Session = {
    ...workspace.savedTabs(), layout: { isSidebarHidden, sidebarWidth, editorSize, collapsed },
  }
  return JSON.stringify(session)
}

async function saveSession(): Promise<void> {
  const session = currentSession()
  if (session === lastSession) return
  lastSession = session
  await bridge.saveSession(session)
}

function keepSession(): void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const saveSoon = () => {
    clearTimeout(timer)
    timer = setTimeout(() => void attempt(saveSession), 800)
  }
  workspaceStore.subscribe(saveSoon)
  uiStore.subscribe(saveSoon)
}

async function restoreSession(): Promise<void> {
  const saved = await bridge.session()
  if (!saved) return
  const session = JSON.parse(saved) as Session
  uiStore.set(session.layout)
  for (const { path, cursor } of session.tabs) {
    // A file that has since been moved or deleted is simply not reopened.
    const document = await workspace.open(path, { isRestore: true, cursor }).catch(() => null)
    if (document && path === session.active) workspace.activate(document.id)
  }
}

function recordCopies(): void {
  const onCopy = (event: ClipboardEvent) => {
    const text = event.clipboardData?.getData('text/plain') || document.getSelection()?.toString()
    if (text) void libraryActions.recordCopy(text)
  }
  window.addEventListener('copy', onCopy)
  window.addEventListener('cut', onCopy)
}

async function refreshAll(): Promise<void> {
  await workspace.reloadChanged()
  await refreshLibrary()
}

async function flush(): Promise<string | null> {
  const problem = await workspace.flush()
  await saveSession().catch(() => undefined)
  return problem
}

export function openFolder(path: string): void {
  uiStore.set({
    isSidebarHidden: false, expandedFolder: path,
    collapsed: uiStore.get().collapsed.filter((section) => section !== 'folders'),
  })
  void libraryActions.visitFolder(path)
}

export async function start(): Promise<void> {
  handleShortcuts()
  recordCopies()
  listen(
    {
      command: runCommand,
      openPath: (path) => void attempt(() => workspace.open(path)),
      openFolder,
      activated: () => void attempt(refreshAll),
      clipsChanged: () => void attempt(refreshClips),
      clipboardStatus: (clipboardStatus) => libraryStore.set({ clipboardStatus }),
    },
    flush,
  )
  await attempt(restoreSession)
  const { tabs, activeId } = workspaceStore.get()
  if (activeId === null) {
    if (tabs[0]) workspace.activate(tabs[0].id)
    else workspace.newDocument()
  }
  keepSession()
  await Promise.all([
    attempt(refreshLibrary),
    attempt(refreshClips),
    attempt(async () => libraryStore.set({ clipboardStatus: await bridge.clipboardStatus() })),
    attempt(() => bridge.setMenu(menuCommands(displayKey))),
  ])
  await attempt(bridge.ready)
}
