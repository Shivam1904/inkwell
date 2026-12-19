import { type PointerEvent, useMemo, useState } from 'react'
import { groupByDay } from '../core/dates'
import { fuzzyFilter } from '../core/fuzzy'
import { fileName } from '../core/paths'
import { useStore } from '../core/store'
import { bridge } from '../services/bridge'
import { libraryActions, libraryStore } from '../state/library'
import { attempt, uiStore } from '../state/ui'
import { workspace, workspaceStore } from '../state/workspace'
import { ClipList } from './ClipList'
import { DocumentRow } from './DocumentRow'
import { FolderList } from './FolderList'
import { IconButton } from './icons'
import { Section } from './Section'
import { TitleArea } from './TitleArea'

const PAGE = 200

function HistoryList({ filter, activePath }: { filter: string; activePath: string | null }) {
  const history = useStore(libraryStore, (state) => state.history)
  const [limit, setLimit] = useState(PAGE)
  const matching = useMemo(
    () => (filter ? fuzzyFilter(filter, history, ({ path }) => fileName(path), history.length) : history),
    [filter, history],
  )
  const shown = matching.slice(0, limit)
  const groups = filter ? [{ title: '', items: shown }] : groupByDay(shown, new Date())
  if (matching.length === 0) {
    return <p className="hint">{filter ? 'No matching documents.' : 'Start typing. Your document is saved by itself.'}</p>
  }
  return (
    <>
      {groups.map((group) => (
        <div key={group.title}>
          {group.title && <h3 className="group-title">{group.title}</h3>}
          {group.items.map((item) => <DocumentRow key={item.path} item={item} isActive={item.path === activePath} />)}
        </div>
      ))}
      {matching.length > limit && (
        <button type="button" className="text-button" onClick={() => setLimit(limit + PAGE)}>Show more</button>
      )}
    </>
  )
}

function resize(event: PointerEvent<HTMLDivElement>): void {
  if (event.buttons !== 1) return
  uiStore.set({ sidebarWidth: Math.min(480, Math.max(200, event.clientX)) })
}

export function Sidebar() {
  const [filter, setFilter] = useState('')
  const width = useStore(uiStore, (state) => state.sidebarWidth)
  const history = useStore(libraryStore, (state) => state.history)
  const status = useStore(libraryStore, (state) => state.clipboardStatus)
  const activePath = useStore(workspaceStore, ({ tabs, activeId }) => tabs.find(({ id }) => id === activeId)?.path ?? null)
  const pinned = history.filter((item) => item.isPinned)
  const isPaused = status === 'paused'
  return (
    <aside className="sidebar" style={{ width }}>
      <TitleArea />
      <input
        className="filter" type="search" placeholder="Filter documents and copies" aria-label="Filter documents and copies"
        value={filter} spellCheck={false} onChange={(event) => setFilter(event.target.value)}
      />
      {pinned.length > 0 && !filter && (
        <Section id="pinned" title="Pinned">
          {pinned.map((item) => <DocumentRow key={item.path} item={item} isActive={item.path === activePath} />)}
        </Section>
      )}
      <Section
        id="history" title="History"
        actions={<IconButton icon="plus" label="New document" onClick={() => workspace.newDocument()} />}
      >
        <HistoryList filter={filter} activePath={activePath} />
      </Section>
      <Section
        id="folders" title="Folders"
        actions={<IconButton icon="plus" label="Open a folder" onClick={() => void attempt(bridge.chooseToOpen)} />}
      >
        <FolderList />
      </Section>
      <Section
        id="clipboard" title="Clipboard"
        actions={
          <>
            <IconButton
              icon={isPaused ? 'play' : 'pause'} label={isPaused ? 'Keep new copies' : 'Pause'}
              onClick={() => void libraryActions.pauseClipboard(!isPaused)}
            />
            <IconButton icon="trash" label="Clear all except pinned" onClick={() => void libraryActions.clearClips()} />
          </>
        }
      >
        <ClipList filter={filter} />
      </Section>
      <div
        className="resize-handle" onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={resize}
      />
    </aside>
  )
}
