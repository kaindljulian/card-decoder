import { BrowserDialog } from './components/BrowserDialog.tsx'
import { HintDialog } from './components/HintDialog.tsx'
import { LandingPage } from './components/landing/LandingPage.tsx'
import { MainView } from './components/MainView.tsx'
import { catalog, catalogError, loadCatalog } from './state/catalog.ts'
import { route } from './state/route.ts'

function Decoder() {
  if (catalogError.value) {
    return (
      <div role="alert" class="alert alert-error m-4">
        <span>The card list did not load. {catalogError.value}</span>
        <button type="button" class="btn btn-sm" onClick={loadCatalog}>
          Try again
        </button>
      </div>
    )
  }
  if (!catalog.value) {
    return (
      <p class="grid min-h-svh place-items-center" role="status">
        Loading cards…
      </p>
    )
  }
  return (
    <>
      <MainView />
      <HintDialog />
      <BrowserDialog />
    </>
  )
}

export function App() {
  return route.value === '/main' ? <Decoder /> : <LandingPage />
}
