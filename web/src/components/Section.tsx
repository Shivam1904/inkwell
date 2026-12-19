import type { ReactNode } from 'react'
import { useStore } from '../core/store'
import { type SectionId, uiStore } from '../state/ui'
import { Icon } from './icons'

interface Props {
  id: SectionId
  title: string
  actions?: ReactNode
  children: ReactNode
}

function toggle(id: SectionId): void {
  const { collapsed } = uiStore.get()
  uiStore.set({ collapsed: collapsed.includes(id) ? collapsed.filter((each) => each !== id) : [...collapsed, id] })
}

export function Section({ id, title, actions, children }: Props) {
  const isOpen = !useStore(uiStore, (state) => state.collapsed).includes(id)
  return (
    <section className={`section section-${id}${isOpen ? '' : ' is-collapsed'}`} aria-label={title}>
      <header className="section-header">
        <button type="button" className="section-toggle" aria-expanded={isOpen} onClick={() => toggle(id)}>
          <Icon name="chevron" />
          {title}
        </button>
        <span className="section-actions">{actions}</span>
      </header>
      {isOpen && <div className="section-body">{children}</div>}
    </section>
  )
}
