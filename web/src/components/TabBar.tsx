import { useEffect, useRef } from 'react'
import { displayPath } from '../core/paths'
import { useStore } from '../core/store'
import { uiStore } from '../state/ui'
import { type Tab, workspace, workspaceStore } from '../state/workspace'
import { IconButton } from './icons'
import { dragWindow } from './TitleArea'

function TabItem({ tab, isActive }: { tab: Tab; isActive: boolean }) {
  const element = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (isActive) element.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [isActive])
  return (
    <div
      ref={element} className={`tab${isActive ? ' is-active' : ''}${tab.problem ? ' has-problem' : ''}`}
      onAuxClick={(event) => event.button === 1 && void workspace.close(tab.id)}
    >
      <button
        type="button" role="tab" aria-selected={isActive} className="tab-label"
        title={tab.path ? displayPath(tab.path) : 'Not saved yet. It is saved when you type.'}
        onClick={() => workspace.activate(tab.id)}
      >
        {tab.name}
      </button>
      <IconButton icon="close" label={`Close ${tab.name}`} onClick={() => void workspace.close(tab.id)} />
    </div>
  )
}

export function TabBar() {
  const tabs = useStore(workspaceStore, (state) => state.tabs)
  const activeId = useStore(workspaceStore, (state) => state.activeId)
  const isSidebarHidden = useStore(uiStore, (state) => state.isSidebarHidden)
  return (
    <div className={`tab-bar${isSidebarHidden ? ' clears-window-buttons' : ''}`} role="tablist" onMouseDown={dragWindow}>
      {tabs.map((tab) => <TabItem key={tab.id} tab={tab} isActive={tab.id === activeId} />)}
      <IconButton icon="plus" label="New document" onClick={() => workspace.newDocument()} />
    </div>
  )
}
