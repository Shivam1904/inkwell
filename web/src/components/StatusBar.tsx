import { displayPath } from '../core/paths'
import { useStore } from '../core/store'
import { type Tab, workspaceStore } from '../state/workspace'

function saveStatus(tab: Tab | undefined): string {
  if (!tab) return ''
  if (tab.problem) return `Not saved: ${tab.problem} Trying again.`
  if (!tab.path) return 'New document'
  return tab.isDirty ? 'Saving…' : 'Saved'
}

export function StatusBar() {
  const { cursor, languageName, tabs, activeId } = useStore(workspaceStore, (state) => state)
  const tab = tabs.find(({ id }) => id === activeId)
  const selection =
    cursor.selections > 1 ? `${cursor.selections} selections` : cursor.selected > 0 ? `${cursor.selected} selected` : ''
  return (
    <footer className="status-bar">
      <span className={tab?.problem ? 'is-problem' : ''}>{saveStatus(tab)}</span>
      <span className="status-path">{tab?.path ? displayPath(tab.path) : ''}</span>
      {selection && <span>{selection}</span>}
      <span>Line {cursor.line}, Column {cursor.column}</span>
      <span>{languageName}</span>
    </footer>
  )
}
