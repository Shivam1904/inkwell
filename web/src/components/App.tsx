import { type CSSProperties, useEffect, useRef } from 'react'
import { useStore } from '../core/store'
import { bridge } from '../services/bridge'
import { attempt, uiStore } from '../state/ui'
import { workspace, workspaceStore } from '../state/workspace'
import { Palette } from './Palette'
import { Sidebar } from './Sidebar'
import { StatusBar } from './StatusBar'
import { TabBar } from './TabBar'

const NOTICE_TIME = 6000

function EditorPane() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => (host.current ? workspace.mount(host.current) : undefined), [])
  return <div className="editor" ref={host} />
}

function Notice() {
  const notice = useStore(uiStore, (state) => state.notice)
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => uiStore.set({ notice: null }), NOTICE_TIME)
    return () => clearTimeout(timer)
  }, [notice])
  if (!notice) return null
  return <p className={`notice${notice.isProblem ? ' is-problem' : ''}`} role="status">{notice.text}</p>
}

function useWindowTitle(): void {
  const name = useStore(workspaceStore, ({ tabs, activeId }) => tabs.find(({ id }) => id === activeId)?.name ?? 'Inkwell')
  useEffect(() => void attempt(() => bridge.setTitle(name)), [name])
}

export function App() {
  const palette = useStore(uiStore, (state) => state.palette)
  const isSidebarHidden = useStore(uiStore, (state) => state.isSidebarHidden)
  const editorSize = useStore(uiStore, (state) => state.editorSize)
  useWindowTitle()
  return (
    <div className="app" style={{ '--editor-size': `${editorSize}px` } as CSSProperties}>
      {!isSidebarHidden && <Sidebar />}
      <main className="main">
        <TabBar />
        <EditorPane />
        <StatusBar />
      </main>
      {palette && <Palette key={`${palette.mode}${palette.folder ?? ''}`} {...palette} />}
      <Notice />
    </div>
  )
}
