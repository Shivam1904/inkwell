import { editorCommands } from '../editor/keymap'
import { matchesKey } from '../core/keys'
import { bridge, type MenuCommand } from '../services/bridge'
import { libraryActions } from './library'
import { attempt, type PaletteMode, uiStore } from './ui'
import { workspace } from './workspace'

interface AppCommand extends MenuCommand {
  run: () => unknown
}

const show = (mode: PaletteMode) => () => uiStore.set({ palette: { mode } })

function zoom(change: number | null): void {
  const { editorSize } = uiStore.get()
  uiStore.set({ editorSize: change === null ? 14 : Math.min(32, Math.max(9, editorSize + change)) })
  requestAnimationFrame(() => workspace.view?.requestMeasure())
}

const withActivePath = (action: (path: string) => Promise<unknown>) => () =>
  attempt(async () => {
    const path = workspace.active?.path
    if (path) await action(path)
  })

const toggleSidebar = () => uiStore.set({ isSidebarHidden: !uiStore.get().isSidebarHidden })

const appCommands: AppCommand[] = [
  { id: 'new', title: 'New Document', menu: 'File', key: 'Mod-n', run: () => workspace.newDocument() },
  { id: 'open', title: 'Open File or Folder…', menu: 'File', key: 'Mod-o', run: () => attempt(bridge.chooseToOpen) },
  { id: 'quickOpen', title: 'Go to File…', menu: 'File', key: 'Mod-p', run: show('files') },
  { id: 'close', title: 'Close Tab', menu: 'File', key: 'Mod-w', run: () => closeActive() },
  { id: 'reopen', title: 'Reopen Closed Tab', menu: 'File', key: 'Mod-Shift-t', run: () => attempt(() => workspace.reopenClosed()) },
  { id: 'reveal', title: 'Show in Finder', menu: 'File', run: withActivePath(bridge.reveal) },
  { id: 'pin', title: 'Pin or Unpin Document', menu: 'File', run: withActivePath(libraryActions.togglePin) },
  { id: 'trash', title: 'Move to Trash', menu: 'File', run: withActivePath((path) => workspace.trash(path)) },
  { id: 'notesFolder', title: 'Change Default Folder…', menu: 'File', run: () => libraryActions.chooseNotesFolder() },
  { id: 'pasteHistory', title: 'Paste from History…', menu: 'Edit', key: 'Mod-Alt-v', run: show('clips') },
  { id: 'findInFiles', title: 'Find in All Documents…', menu: 'Find', key: 'Mod-Shift-f', run: show('search') },
  { id: 'commands', title: 'Command Palette…', menu: 'View', key: 'Mod-Shift-p', run: show('commands') },
  { id: 'sidebar', title: 'Show or Hide Left Panel', menu: 'View', key: 'Mod-k Mod-b', run: toggleSidebar },
  { id: 'nextTab', title: 'Next Tab', menu: 'View', key: 'Ctrl-Tab', run: () => workspace.activateBy(1) },
  { id: 'previousTab', title: 'Previous Tab', menu: 'View', key: 'Ctrl-Shift-Tab', run: () => workspace.activateBy(-1) },
  { id: 'larger', title: 'Larger Text', menu: 'View', key: 'Mod-=', run: () => zoom(1) },
  { id: 'smaller', title: 'Smaller Text', menu: 'View', key: 'Mod--', run: () => zoom(-1) },
  { id: 'normalSize', title: 'Normal Text Size', menu: 'View', key: 'Mod-0', run: () => zoom(null) },
]

function closeActive(): void {
  const { active } = workspace
  if (active) void workspace.close(active.id)
}

const inputCommands: Record<string, string> = { undo: 'undo', redo: 'redo', selectAll: 'selectAll' }

const isEditorFocused = () => workspace.view?.hasFocus ?? false
const isTyping = () => document.activeElement instanceof HTMLInputElement

const runnableEditorCommands: AppCommand[] = editorCommands.map(({ id, title, menu, key, run }) => ({
  id, title, menu, key,
  run: () => {
    const inputCommand = inputCommands[id]
    // These come from the menu bar, and should act on the field being typed in.
    if (inputCommand && isTyping() && !isEditorFocused()) return document.execCommand(inputCommand)
    if (!workspace.view) return false
    workspace.view.focus()
    return run(workspace.view)
  },
}))

export const commands: AppCommand[] = [...appCommands, ...runnableEditorCommands]

/** For the menu bar. Two-stroke shortcuts cannot be menu shortcuts, so they are written into the title. */
export const menuCommands = (display: (key: string) => string): MenuCommand[] =>
  commands.map(({ id, title, menu, key }) =>
    key?.includes(' ') ? { id, title: `${title}  (${display(key)})`, menu } : { id, title, menu, key })

export function runCommand(id: string): void {
  commands.find((command) => command.id === id)?.run()
}

/** Handles app-wide shortcuts before the editor sees them. Editor shortcuts stay with the editor. */
export function handleShortcuts(): () => void {
  let chordStart: string | null = null
  const onKeyDown = (event: KeyboardEvent) => {
    if (['Meta', 'Control', 'Shift', 'Alt'].includes(event.key)) return
    const started = chordStart
    chordStart = matchesKey('Mod-k', event) ? 'Mod-k' : null
    const command = appCommands.find(({ key }) => {
      if (!key) return false
      const [first = '', second] = key.split(' ')
      return second ? first === started && matchesKey(second, event) : !started && matchesKey(key, event)
    })
    const tabNumber = event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey ? Number(event.key) : 0
    if (!command && !(tabNumber >= 1 && tabNumber <= 9)) return
    event.preventDefault()
    event.stopPropagation()
    if (command) command.run()
    else workspace.activateAt(tabNumber - 1)
  }
  window.addEventListener('keydown', onKeyDown, true)
  return () => window.removeEventListener('keydown', onKeyDown, true)
}
