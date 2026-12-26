import { useRef } from 'preact/hooks';
import { formatValue, PROPERTY_LABELS } from '../domain/cards.ts';
import {
    currentCard,
    knowledge,
    slots,
    solvedCard,
    toggleMatch,
} from '../state.ts';
import { YgoCard, type RenderPart } from './YgoCard.tsx';

const MAX_TILT = 8;

/** Turns each printed property into a button that marks it as a match. */
const matchButton: RenderPart = (property, content) => {
    const slot = slots.value.find((s) => s.property === property)!;
    const state = slot.isMatch ? 'is-match' : slot.isLocked ? 'is-miss' : '';
    return (
        <button
            type='button'
            class={`part ${state}`}
            aria-pressed={slot.isMatch}
            aria-label={`${PROPERTY_LABELS[property]} ${formatValue(property, slot.value)} matches`}
            title={PROPERTY_LABELS[property]}
            disabled={slot.isLocked}
            onClick={() => toggleMatch(property)}
        >
            {content}
        </button>
    );
};

/** The card to guess. While there is none, its other side shows what is known about the target. */
export function GuessCard() {
    const ref = useRef<HTMLDivElement>(null);
    const card = currentCard.value;
    // Stays on the front while the card turns over, so it does not go blank.
    const lastCard = useRef(card);
    if (card) lastCard.current = card;
    const front = lastCard.current;

    const tilt = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        const element = ref.current!;
        const box = element.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width;
        const y = (event.clientY - box.top) / box.height;
        element.classList.add('is-tilting');
        element.style.setProperty('--tilt-y', `${(x - 0.5) * 2 * MAX_TILT}deg`);
        element.style.setProperty('--tilt-x', `${(0.5 - y) * 2 * MAX_TILT}deg`);
        element.style.setProperty('--glare-x', `${x * 100}%`);
        element.style.setProperty('--glare-y', `${y * 100}%`);
    };

    const release = () => {
        const element = ref.current!;
        element.classList.remove('is-tilting');
        element.style.setProperty('--tilt-x', '0deg');
        element.style.setProperty('--tilt-y', '0deg');
    };

    return (
        <div
            ref={ref}
            class='card3d hero-card mx-auto w-[min(100%,calc((100svh-10.6rem)*59/86))] drop-shadow-[0_26px_34px_#0008] [view-transition-name:big-card] perspective-[380svh]'
            onPointerMove={tilt}
            onPointerLeave={release}
        >
            <div
                class='card3d-body'
                style={{ '--flip': card ? '0deg' : '180deg' }}
            >
                <div class='card3d-face' inert={!card}>
                    {front && (
                        <YgoCard
                            card={front}
                            large
                            part={
                                card && !solvedCard.value
                                    ? matchButton
                                    : undefined
                            }
                        />
                    )}
                    <div class='card3d-glare' />
                </div>
                <div class='card3d-face is-back' aria-hidden='true'>
                    <YgoCard
                        card={Object.fromEntries(knowledge.value.revealed)}
                    />
                    <div class='card3d-glare' />
                </div>
            </div>
        </div>
    );
}
