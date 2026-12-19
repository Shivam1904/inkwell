import { useEffect, useState } from 'react'
import { displayPath } from '../core/paths'
import { useStore } from '../core/store'
import { bridge, type FolderEntry, type FrequentFolder } from '../services/bridge'
import { libraryActions, libraryStore } from '../state/library'
import { attempt, uiStore } from '../state/ui'
import { workspace } from '../state/workspace'
import { Icon, IconButton } from './icons'

function FolderContents({ path }: { path: string }) {
  const [entries, setEntries] = useState<FolderEntry[] | null>(null)
  const [opened, setOpened] = useState<string | null>(null)
  // The history changes whenever files do, so it is a good moment to look again.
  const history = useStore(libraryStore, (state) => state.history)

  useEffect(() => {
    let isCurrent = true
    void attempt(async () => {
      const found = await bridge.folderContents(path)
      if (isCurrent) setEntries(found)
    })
    return () => {
      isCurrent = false
    }
  }, [path, history])

  if (!entries) return null
  if (entries.length === 0) return <p className="hint">No text files here.</p>
  return (
    <div className="folder-contents">
      {entries.map((entry) => (
        <div key={entry.path}>
          <div className="row">
            <button
              type="button" className="row-main" title={displayPath(entry.path)}
              aria-expanded={entry.isFolder ? opened === entry.path : undefined}
              onClick={() =>
                entry.isFolder
                  ? setOpened(opened === entry.path ? null : entry.path)
                  : void attempt(() => workspace.open(entry.path))}
            >
              <Icon name={entry.isFolder ? 'folder' : 'file'} />
              <span className="row-label">{entry.name}</span>
            </button>
          </div>
          {opened === entry.path && <FolderContents path={entry.path} />}
        </div>
      ))}
    </div>
  )
}

function FolderRow({ folder }: { folder: FrequentFolder }) {
  const isOpen = useStore(uiStore, (state) => state.expandedFolder) === folder.path
  const toggle = () => {
    uiStore.set({ expandedFolder: isOpen ? null : folder.path })
    if (!isOpen && !folder.isDefault) void libraryActions.visitFolder(folder.path)
  }
  return (
    <>
      <div className="row">
        <button type="button" className="row-main" aria-expanded={isOpen} title={displayPath(folder.path)} onClick={toggle}>
          <Icon name="folder" />
          <span className="row-label">{folder.name}</span>
          {folder.isDefault && <span className="row-detail">Default</span>}
        </button>
        <span className="row-actions">
          <IconButton
            icon="search" label={`Find in ${folder.name}`}
            onClick={() => uiStore.set({ palette: { mode: 'search', folder: folder.path } })}
          />
          {!folder.isDefault && (
            <IconButton icon="close" label="Remove from list" onClick={() => void libraryActions.forgetFolder(folder.path)} />
          )}
        </span>
      </div>
      {isOpen && <FolderContents path={folder.path} />}
    </>
  )
}

export function FolderList() {
  const folders = useStore(libraryStore, (state) => state.folders)
  return (
    <>
      {folders.map((folder) => <FolderRow key={folder.path} folder={folder} />)}
      {folders.length <= 1 && <p className="hint">Folders you open files from appear here, most used first.</p>}
    </>
  )
}
