import { signal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import {
    distinctValues,
    formatValue,
    PROPERTIES,
    PROPERTY_LABELS,
    type Property,
} from '../domain/cards.ts';
import { addObservation, candidates, knowledge } from '../state.ts';
import { PropertyIcon, PropertyText } from './Property.tsx';

const isOpen = signal(false);
const mode = signal<'hint' | 'clue'>('hint');
const chosen = signal<Property | null>(null);
const search = signal('');

/** Opens the dialog to record a paid hint or the free starting clue. */
export function openHintDialog(nextMode: 'hint' | 'clue' = 'hint') {
    mode.value = nextMode;
    chosen.value = null;
    search.value = '';
    isOpen.value = true;
}

function ValuePicker({ property }: { property: Property }) {
    const values = distinctValues(candidates.value, property);
    const text = search.value.trim().toLowerCase();
    const shown = values.filter((v) =>
        formatValue(property, v).toLowerCase().includes(text),
    );
    return (
        <>
            {values.length > 20 && (
                <input
                    type='search'
                    class='input w-full'
                    placeholder={`Find a value, like ${formatValue(property, values[values.length >> 1])}`}
                    aria-label='Find a value'
                    value={search.value}
                    onInput={(event) =>
                        (search.value = event.currentTarget.value)
                    }
                />
            )}
            <div class='flex max-h-72 flex-wrap content-start gap-2 overflow-y-auto'>
                {shown.map((value) => (
                    <button
                        key={String(value)}
                        type='button'
                        class='btn'
                        onClick={() => {
                            addObservation({
                                kind: mode.value,
                                property,
                                value,
                            });
                            isOpen.value = false;
                        }}
                    >
                        <PropertyText property={property} value={value} />
                    </button>
                ))}
                {shown.length === 0 && <p>No remaining card has that value.</p>}
            </div>
        </>
    );
}

/** Records what a hint or starting clue revealed: first the property, then its value. */
export function HintDialog() {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        if (isOpen.value) ref.current!.showModal();
        else ref.current!.close();
    }, [isOpen.value]);

    const property = chosen.value;
    return (
        <dialog ref={ref} class='modal' onClose={() => (isOpen.value = false)}>
            <div class='modal-box flex max-w-2xl flex-col gap-4'>
                <h2 class='text-xl font-bold'>
                    {mode.value === 'clue'
                        ? 'What is the starting clue?'
                        : 'What did the hint reveal?'}
                </h2>
                <div class='grid grid-cols-2 gap-2 sm:grid-cols-3'>
                    {PROPERTIES.map((p) => (
                        <button
                            key={p}
                            type='button'
                            class={`btn btn-lg justify-start ${p === property ? 'btn-primary' : ''}`}
                            aria-pressed={p === property}
                            disabled={knowledge.value.revealed.has(p)}
                            onClick={() => {
                                chosen.value = p;
                                search.value = '';
                            }}
                        >
                            <PropertyIcon property={p} />
                            {PROPERTY_LABELS[p]}
                        </button>
                    ))}
                </div>
                {isOpen.value && property && (
                    <ValuePicker property={property} />
                )}
                <form method='dialog' class='modal-action mt-0'>
                    <button class='btn btn-ghost'>Cancel</button>
                </form>
            </div>
            <form method='dialog' class='modal-backdrop'>
                <button>Close</button>
            </form>
        </dialog>
    );
}
