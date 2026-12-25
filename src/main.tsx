import { render } from 'preact'
import './index.css'
import { App } from './app.tsx'
import { startAdvisor } from './state/advice.ts'
import { loadCatalog } from './state/catalog.ts'

void loadCatalog()
startAdvisor()
render(<App />, document.getElementById('app')!)
