import { computed, signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import {
    distinctValues,
    formatValue,
    PROPERTIES,
    PROPERTY_LABELS,
    type Card,
    type Property,
    type PropertyValue,
} from '../domain/cards.ts';
import { candidates, catalog, currentCard, showCard } from '../state.ts';
import { YgoCard } from './YgoCard.tsx';

type SortKey = 'name' | 'level' | 'atk' | 'def';

const SORT_LABELS: Record<SortKey, string> = {
    name: 'Name',
    level: 'Level',
    atk: 'ATK',
    def: 'DEF',
};

const isOpen = signal(false);
const query = signal('');
/** Hides cards that the history rules out, like the in-game Filter button. */
const onlyCandidates = signal(true);
const filters = signal<Partial<Record<Property, PropertyValue>>>({});
const sortKey = signal<SortKey>('name');

export const openBrowser = () => (isOpen.value = true);

function setFilter(property: Property, value: PropertyValue | undefined) {
    const next = { ...filters.value };
    if (value === undefined) delete next[property];
    else next[property] = value;
    filters.value = next;
}

const filterOptions = computed(() => {
    const cards = catalog.value?.cards ?? [];
    return Object.fromEntries(
        PROPERTIES.map((property) => [
            property,
            distinctValues(cards, property),
        ]),
    ) as Record<Property, PropertyValue[]>;
});

const visibleCards = computed<Card[]>(() => {
    const source = onlyCandidates.value
        ? candidates.value
        : (catalog.value?.cards ?? []);
    const text = query.value.trim().toLowerCase();
    const active = PROPERTIES.filter((property) => property in filters.value);
    const key = sortKey.value;

    const matching = source.filter(
        (card) =>
            active.every(
                (property) => card[property] === filters.value[property],
            ) &&
            (!text || card.name.toLowerCase().includes(text)),
    );
    // The catalog is already sorted by name, and sorting is stable.
    if (key === 'name') return matching;
    // Links have no DEF and sort below every other card.
    return matching.sort((a, b) => (b[key] ?? -2) - (a[key] ?? -2));
});

function pick(card: Card) {
    showCard(card);
    isOpen.value = false;
}

const MIN_COLUMN_WIDTH = 92;
const OVERSCAN_ROWS = 2;

/** A scrolling grid that only renders the rows in view. */
function CardGrid({ cards }: { cards: readonly Card[] }) {
    const ref = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [scrollTop, setScrollTop] = useState(0);

    useLayoutEffect(() => {
        const element = ref.current!;
        const observer = new ResizeObserver(() =>
            setSize({
                width: element.clientWidth,
                height: element.clientHeight,
            }),
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    // A new list starts at the top.
    useLayoutEffect(() => {
        ref.current!.scrollTop = 0;
        setScrollTop(0);
    }, [cards]);

    const columns = Math.max(1, Math.floor(size.width / MIN_COLUMN_WIDTH));
    const height = ((size.width / columns - 8) * 86) / 59 + 30;
    const rows = Math.ceil(cards.length / columns);
    const firstRow = Math.max(
        0,
        Math.floor(scrollTop / height) - OVERSCAN_ROWS,
    );
    const lastRow = Math.min(
        rows,
        Math.ceil((scrollTop + size.height) / height) + OVERSCAN_ROWS,
    );

    return (
        <div
            ref={ref}
            class='min-h-0 grow [scrollbar-gutter:stable] overflow-y-auto'
            onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        >
            <div style={{ height: `${rows * height}px` }}>
                {size.width > 0 && (
                    <div
                        class='grid'
                        style={{
                            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                            gridAutoRows: `${height}px`,
                            transform: `translateY(${firstRow * height}px)`,
                        }}
                    >
                        {cards
                            .slice(firstRow * columns, lastRow * columns)
                            .map((card) => {
                                const isSelected = currentCard.value === card;
                                return (
                                    <button
                                        key={card.id}
                                        type='button'
                                        title={card.name}
                                        class={`m-1 min-w-0 cursor-pointer rounded-sm ${isSelected ? 'outline-primary outline-3 outline-offset-1' : 'hover:brightness-115'}`}
                                        onClick={() => pick(card)}
                                    >
                                        <YgoCard card={card} />
                                        <span class='mt-1 block truncate text-xs'>
                                            {card.name}
                                        </span>
                                    </button>
                                );
                            })}
                    </div>
                )}
            </div>
        </div>
    );
}

function BrowserBody() {
    const total = catalog.value!.cards.length;
    const options = filterOptions.value;
    return (
        <div class='flex h-full flex-col gap-2'>
            <input
                type='search'
                class='input input-sm w-full shrink-0'
                placeholder='Text search'
                aria-label='Search cards by name'
                value={query.value}
                onInput={(event) => (query.value = event.currentTarget.value)}
            />
            <div class='grid grid-cols-3 gap-1'>
                {PROPERTIES.map((property) => {
                    const values = options[property];
                    const active =
                        property in filters.value
                            ? values.indexOf(filters.value[property]!)
                            : '';
                    return (
                        <select
                            key={property}
                            aria-label={PROPERTY_LABELS[property]}
                            class='select select-sm'
                            value={active}
                            onChange={(event) => {
                                const { value } = event.currentTarget;
                                setFilter(
                                    property,
                                    value === ''
                                        ? undefined
                                        : values[Number(value)],
                                );
                            }}
                        >
                            <option value=''>
                                {PROPERTY_LABELS[property]}
                            </option>
                            {values.map((value, i) => (
                                <option key={i} value={i}>
                                    {formatValue(property, value)}
                                </option>
                            ))}
                        </select>
                    );
                })}
            </div>
            <div class='flex flex-wrap items-center justify-between gap-2 text-sm'>
                <label class='flex items-center gap-2'>
                    <input
                        type='checkbox'
                        class='toggle toggle-sm'
                        checked={onlyCandidates.value}
                        onChange={(event) =>
                            (onlyCandidates.value = event.currentTarget.checked)
                        }
                    />
                    Only candidates
                </label>
                <button
                    type='button'
                    class='btn btn-xs'
                    onClick={() => {
                        query.value = '';
                        filters.value = {};
                    }}
                >
                    Clear
                </button>
                <select
                    aria-label='Sort by'
                    class='select select-sm w-auto'
                    value={sortKey.value}
                    onChange={(event) =>
                        (sortKey.value = event.currentTarget.value as SortKey)
                    }
                >
                    {Object.entries(SORT_LABELS).map(([key, label]) => (
                        <option key={key} value={key}>
                            Sort: {label}
                        </option>
                    ))}
                </select>
            </div>
            <p class='text-center font-bold' role='status'>
                {visibleCards.value.length}/{total}
            </p>
            <CardGrid cards={visibleCards.value} />
        </div>
    );
}

/** The card list as a panel from the right. Closes once a card is picked. */
export function CardBrowser() {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        if (isOpen.value) ref.current!.showModal();
        else ref.current!.close();
    }, [isOpen.value]);

    return (
        <dialog
            ref={ref}
            class='modal modal-end'
            onClose={() => (isOpen.value = false)}
        >
            <div class='modal-box flex w-136 max-w-full flex-col gap-3'>
                <div class='flex items-center justify-between'>
                    <h2 class='text-xl font-bold'>Pick a card</h2>
                    <form method='dialog'>
                        <button class='btn btn-ghost btn-sm'>Close</button>
                    </form>
                </div>
                <div class='min-h-0 grow'>
                    {isOpen.value && <BrowserBody />}
                </div>
            </div>
            <form method='dialog' class='modal-backdrop'>
                <button>Close</button>
            </form>
        </dialog>
    );
}
