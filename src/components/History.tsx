import { formatValue, PROPERTIES, PROPERTY_LABELS } from '../domain/cards.ts';
import { catalog, observations, removeObservation } from '../state.ts';
import { PropertyIcon } from './Property.tsx';
import { YgoCard } from './YgoCard.tsx';

/** Guesses and hints for the current target, in the order they were made. */
export function History() {
    if (observations.value.length === 0) return null;
    return (
        <section class='flex min-h-0 flex-col'>
            <h2 class='mb-2 text-2xl font-bold tracking-[-0.015em]'>History</h2>
            <ol class='flex min-h-0 flex-col gap-2 overflow-y-auto pr-1'>
                {observations.value.map((observation, index) => {
                    const card =
                        observation.kind === 'guess'
                            ? catalog.value?.byId.get(observation.cardId)
                            : undefined;
                    const title =
                        card?.name ??
                        (observation.kind === 'clue'
                            ? 'Starting clue'
                            : 'Hint');
                    return (
                        <li key={index} class='flex items-center gap-3'>
                            <div class='w-9 shrink-0'>
                                {card ? (
                                    <YgoCard card={card} />
                                ) : (
                                    <div class='aspect-59/86 rounded-sm bg-[#1d9a7e]' />
                                )}
                            </div>
                            <div class='min-w-0 grow'>
                                <p
                                    class={`truncate leading-tight font-bold ${card ? "font-['Alegreya_Variable',Georgia,serif] text-lg" : ''}`}
                                >
                                    {title}
                                </p>
                                <div class='mt-1 flex gap-1'>
                                    {PROPERTIES.map((property) => {
                                        const isMatch =
                                            observation.kind === 'guess'
                                                ? observation.matches[property]
                                                : observation.property ===
                                                  property;
                                        const value =
                                            observation.kind === 'guess'
                                                ? card?.[property]
                                                : isMatch
                                                  ? observation.value
                                                  : undefined;
                                        return (
                                            <span
                                                key={property}
                                                title={`${PROPERTY_LABELS[property]}${value === undefined ? '' : ` ${formatValue(property, value)}`}`}
                                                class={`grid size-7 place-items-center rounded ${isMatch ? 'bg-success text-success-content' : 'bg-black/35'}`}
                                            >
                                                <PropertyIcon
                                                    property={property}
                                                    class='size-4'
                                                />
                                            </span>
                                        );
                                    })}
                                </div>
                            </div>
                            <button
                                type='button'
                                class='link text-sm'
                                aria-label={`Remove entry ${index + 1}, ${title}`}
                                onClick={() => removeObservation(index)}
                            >
                                Remove
                            </button>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
