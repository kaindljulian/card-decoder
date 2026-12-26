import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';

type Route = '/' | '/main';

const readRoute = (): Route =>
    location.pathname.replace(/\/+$/, '') === '/main' ? '/main' : '/';

export const route = signal(readRoute());

addEventListener('popstate', () => (route.value = readRoute()));

/** Changes the page. The big card moves over to its new place if the browser can animate it. */
function navigate(to: Route) {
    if (to === route.value) return;
    const change = () => {
        history.pushState(null, '', to);
        route.value = to;
        scrollTo(0, 0);
    };
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || isCalm) return change();
    document.startViewTransition(async () => {
        change();
        await new Promise((resolve) => setTimeout(resolve));
    });
}

/** A link inside the app. Opening it in a new tab still works. */
export function Link({
    to,
    class: className,
    children,
}: {
    to: Route;
    class?: string;
    children: ComponentChildren;
}) {
    return (
        <a
            href={to}
            class={className}
            onClick={(event) => {
                if (
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                )
                    return;
                event.preventDefault();
                navigate(to);
            }}
        >
            {children}
        </a>
    );
}
