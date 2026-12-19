import { useState } from 'react'
import { displayPath, fileName, folderOf } from '../core/paths'
import { bridge, type HistoryItem } from '../services/bridge'
import { libraryActions } from '../state/library'
import { attempt } from '../state/ui'
import { workspace } from '../state/workspace'
import { IconButton } from './icons'

interface RenameProps {
  name: string
  onDone: (name: string | null) => void
}

function RenameField({ name, onDone }: RenameProps) {
  const dot = name.lastIndexOf('.')
  return (
    <input
      className="rename-field" aria-label="New name" defaultValue={name} autoFocus spellCheck={false}
      onFocus={(event) => event.target.setSelectionRange(0, dot > 0 ? dot : name.length)}
      onBlur={(event) => onDone(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
        if (event.key === 'Escape') onDone(null)
      }}
    />
  )
}

export function DocumentRow({ item, isActive }: { item: HistoryItem; isActive: boolean }) {
  const [isRenaming, setRenaming] = useState(false)
  const name = fileName(item.path)

  const finish = (newName: string | null) => {
    setRenaming(false)
    if (newName?.trim() && newName !== name) void attempt(() => workspace.rename(item.path, newName.trim()))
  }

  if (isRenaming) return <div className="row"><RenameField name={name} onDone={finish} /></div>
  return (
    <div className={`row${isActive ? ' is-active' : ''}`}>
      <button
        type="button" className="row-main" title={`${displayPath(item.path)}\nDouble-click to rename`}
        onClick={() => void attempt(() => workspace.open(item.path))} onDoubleClick={() => setRenaming(true)}
      >
        <span className="row-label">{name}</span>
        {item.isElsewhere && <span className="row-detail">{displayPath(folderOf(item.path))}</span>}
      </button>
      <span className="row-actions">
        <IconButton icon="pin" label={item.isPinned ? 'Unpin' : 'Pin'} onClick={() => void libraryActions.togglePin(item.path)} />
        <IconButton icon="finder" label="Show in Finder" onClick={() => void attempt(() => bridge.reveal(item.path))} />
        <IconButton icon="trash" label="Move to Trash" onClick={() => void attempt(() => workspace.trash(item.path))} />
      </span>
    </div>
  )
}
