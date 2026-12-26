import { CardBrowser } from './components/CardBrowser.tsx';
import { HintDialog } from './components/HintDialog.tsx';
import { LandingPage } from './components/landing/LandingPage.tsx';
import { MainView } from './components/MainView.tsx';
import { route } from './router.tsx';
import { catalog, catalogError, loadCatalog } from './state.ts';

function Decoder() {
    if (catalogError.value) {
        return (
            <div role='alert' class='alert alert-error m-4'>
                <span>The card list did not load. {catalogError.value}</span>
                <button type='button' class='btn btn-sm' onClick={loadCatalog}>
                    Try again
                </button>
            </div>
        );
    }
    if (!catalog.value) {
        return (
            <p class='grid min-h-svh place-items-center' role='status'>
                Loading cards…
            </p>
        );
    }
    return (
        <>
            <MainView />
            <HintDialog />
            <CardBrowser />
        </>
    );
}

export function App() {
    return route.value === '/main' ? <Decoder /> : <LandingPage />;
}
