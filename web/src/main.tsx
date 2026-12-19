import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { App } from './components/App'
import { start } from './state/startup'
import './styles/tokens.css'
import './styles/app.css'
import './styles/editor.css'

if (import.meta.env.DEV && !window.webkit?.messageHandlers?.native) {
  const { installFakeBackend } = await import('./dev/fakeBackend')
  installFakeBackend()
}

const root = document.getElementById('root')
if (root) {
  flushSync(() => createRoot(root).render(<App />))
  await start()
}
