import { render } from 'preact';
import './index.css';
import { App } from './app.tsx';
import { loadCatalog, startAdvisor } from './state.ts';

void loadCatalog();
startAdvisor();
render(<App />, document.getElementById('app')!);
