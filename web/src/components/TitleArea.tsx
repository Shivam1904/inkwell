import type { MouseEvent } from 'react'
import { bridge } from '../services/bridge'
import { attempt } from '../state/ui'

/** Lets an empty part of the window top move the window, as a title bar would. */
export function dragWindow(event: MouseEvent): void {
  if (event.button !== 0 || event.target !== event.currentTarget) return
  void attempt(event.detail === 2 ? bridge.zoomWindow : bridge.dragWindow)
}

export const TitleArea = () => <div className="title-area" onMouseDown={dragWindow} />
