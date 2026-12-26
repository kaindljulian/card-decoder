import { useEffect } from 'preact/hooks';
import { PROPERTIES, PROPERTY_LABELS } from '../domain/cards.ts';
import {
    ATTEMPTS_PER_DAY,
    HINTS_PER_DAY,
    type Stock,
} from '../domain/rules.ts';
import { Link } from '../router.tsx';
import {
    candidates,
    claimDailyLogin,
    currentCard,
    knowledge,
    resetSession,
    setStock,
    showBlankCard,
    solvedCard,
    stock,
} from '../state.ts';
import { openBrowser } from './CardBrowser.tsx';
import { GuessCard } from './GuessCard.tsx';
import { openHintDialog } from './HintDialog.tsx';
import { History } from './History.tsx';
import { BestGuesses, GuessActions, nextMove } from './NextMove.tsx';
import { PropertyIcon, PropertyText } from './Property.tsx';
import './mainView.css';

function StockField({ label, field }: { label: string; field: keyof Stock }) {
    return (
        <label
            class='flex items-baseline gap-1.5'
            title='Click the number to change it'
        >
            <span class='text-sm'>{label}</span>
            <input
                type='number'
                min={0}
                max={99}
                class='stock-number'
                value={stock.value[field]}
                onChange={(event) => {
                    const value = Math.trunc(event.currentTarget.valueAsNumber);
                    if (value >= 0) setStock({ [field]: value });
                    else event.currentTarget.value = String(stock.value[field]);
                }}
            />
        </label>
    );
}

function TopBar() {
    return (
        <header class='flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-2.5'>
            <h1 class="mr-auto font-['Alegreya_SC',Georgia,serif] text-2xl font-bold">
                <Link to='/'>Card Decoder Companion</Link>
            </h1>
            <StockField label='Attempts' field='attempts' />
            <StockField label='Hints' field='hints' />
            <StockField label='Logins left' field='loginsLeft' />
            <div class='flex items-center gap-2'>
                <button
                    type='button'
                    class='btn btn-sm btn-primary'
                    title={`Adds ${ATTEMPTS_PER_DAY} attempts and ${HINTS_PER_DAY} hint`}
                    disabled={stock.value.loginsLeft === 0}
                    onClick={claimDailyLogin}
                >
                    Add daily login
                </button>
                <button
                    type='button'
                    class='btn btn-sm btn-ghost text-inherit hover:border-transparent hover:bg-[#ffffff24]'
                    onClick={() => {
                        if (
                            confirm(
                                'Clear the history and start over at challenge 1?',
                            )
                        )
                            resetSession();
                    }}
                >
                    Reset
                </button>
            </div>
        </header>
    );
}

function KnownProperties() {
    const { revealed } = knowledge.value;
    return (
        <section>
            <h2 class='mb-2 text-2xl font-bold tracking-[-0.015em]'>
                What is known
            </h2>
            <dl class='grid grid-cols-[auto_auto_1fr] items-center gap-x-3 gap-y-1.5 text-lg'>
                {PROPERTIES.map((property) => (
                    <div key={property} class='contents'>
                        <dt class='contents'>
                            <PropertyIcon property={property} />
                            <span>{PROPERTY_LABELS[property]}</span>
                        </dt>
                        <dd class='text-right font-bold'>
                            <PropertyText
                                property={property}
                                value={revealed.get(property)}
                            />
                        </dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

function showBlankOnBackground(event: MouseEvent) {
    const target = event.target as Element;
    if (!target.closest('button, a, input, label, .hero-card')) showBlankCard();
}

export function MainView() {
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            // In a dialog, Escape only closes the dialog.
            if (
                event.key === 'Escape' &&
                !document.querySelector('dialog[open]')
            )
                showBlankCard();
        };
        addEventListener('keydown', onKeyDown);
        return () => {
            removeEventListener('keydown', onKeyDown);
            // The next visit starts with the blank card again.
            showBlankCard();
        };
    }, []);

    const move = nextMove();
    const isSolved = solvedCard.value !== null;
    const remaining = candidates.value.length;
    // The blank card already has the target's frame once that is revealed.
    const frame =
        currentCard.value?.frame ?? knowledge.value.revealed.get('frame');
    const [base, pendulum] =
        frame === undefined ? [] : String(frame).split('_');

    return (
        <div
            class='table-top flex min-h-svh flex-col overflow-clip text-white transition-colors duration-700 lg:h-[max(100svh,38rem)]'
            data-frame={base}
            data-pendulum={pendulum ? '' : undefined}
            onClick={showBlankOnBackground}
        >
            <TopBar />
            <main class='grid min-h-0 grow gap-10 px-8 pb-5 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]'>
                <div class='side flex min-h-0 min-w-0 flex-col justify-center-safe gap-[1.6rem] lg:ml-auto lg:w-full lg:max-w-sm'>
                    <div aria-live='polite'>
                        <p>
                            {remaining.toLocaleString('en')}{' '}
                            {remaining === 1 ? 'card' : 'cards'} possible
                        </p>
                        <h2 class='mt-1 text-4xl leading-none font-bold tracking-[-0.015em] text-balance'>
                            {move.title}
                        </h2>
                        {move.detail && (
                            <p class='mt-3 text-xl leading-snug'>
                                {move.detail}
                            </p>
                        )}
                        {move.stats && (
                            <dl class='mt-3 grid grid-cols-2 gap-4'>
                                {move.stats.map(({ label, value }) => (
                                    <div key={label} class='flex flex-col'>
                                        <dt class='text-base'>{label}</dt>
                                        <dd class='text-3xl leading-tight font-bold'>
                                            {value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        )}
                    </div>
                    {!isSolved && move.kind !== 'clue' && (
                        <>
                            <BestGuesses />
                            <button
                                type='button'
                                class='btn self-start'
                                onClick={openBrowser}
                            >
                                Pick another card
                            </button>
                        </>
                    )}
                </div>

                <div class='flex flex-col justify-center gap-3 max-lg:order-first lg:w-[calc((100svh-10.6rem)*59/86)]'>
                    <GuessCard />
                    <div class='relative z-10 flex min-h-12 justify-center gap-2'>
                        <GuessActions move={move} />
                    </div>
                </div>

                <div class='side flex min-h-0 min-w-0 flex-col justify-center-safe gap-[1.6rem] lg:w-full lg:max-w-sm'>
                    <KnownProperties />
                    {!isSolved &&
                        move.kind !== 'hint' &&
                        move.kind !== 'clue' && (
                            <button
                                type='button'
                                class='btn self-start'
                                disabled={stock.value.hints === 0}
                                onClick={() => openHintDialog()}
                            >
                                Enter a hint
                            </button>
                        )}
                    <History />
                </div>
            </main>
        </div>
    );
}
