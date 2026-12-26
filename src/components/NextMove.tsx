import { PROPERTIES } from '../domain/cards.ts';
import {
    advice,
    candidates,
    claimDailyLogin,
    confirmDecoded,
    confirmResult,
    currentCard,
    needsStartingClue,
    session,
    showCard,
    slots,
    solvedCard,
    startNextChallenge,
    stock,
    suggestions,
    type Suggestion,
} from '../state.ts';
import { openHintDialog } from './HintDialog.tsx';
import { YgoCard } from './YgoCard.tsx';

const percent = new Intl.NumberFormat('en', {
    style: 'percent',
    maximumFractionDigits: 1,
});
const count = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });

const formatChance = (chance: number) =>
    chance === 0 ? 'Probe' : chance < 0.001 ? '<0.1%' : percent.format(chance);
const formatLeft = (left: number) => (left < 10 ? decimal : count).format(left);

interface Stat {
    label: string;
    value: string;
}

function guessStats({ solveChance, expectedLeft }: Suggestion): Stat[] {
    const chance = {
        label: 'Chance to be right',
        value: solveChance === 0 ? '0%' : formatChance(solveChance),
    };
    if (solveChance === 1) return [chance];
    // An average over every answer the target can still be, so rarely a whole number.
    return [
        chance,
        { label: 'Average left if wrong', value: formatLeft(expectedLeft) },
    ];
}

interface Move {
    kind:
        | 'solved'
        | 'broken'
        | 'clue'
        | 'thinking'
        | 'guess'
        | 'choose'
        | 'hint'
        | 'wait';
    title: string;
    detail?: string;
    /** Shown in place of the detail. */
    stats?: Stat[];
}

/** What the player should do next, in words. */
export function nextMove(): Move {
    if (solvedCard.value) {
        return {
            kind: 'solved',
            title: 'Decoded!',
            detail: `The card was ${solvedCard.value.name}.`,
        };
    }
    if (candidates.value.length === 0) {
        return {
            kind: 'broken',
            title: 'No card fits',
            detail: 'One entry in the history is wrong. Remove it to continue.',
        };
    }
    if (needsStartingClue.value) {
        return {
            kind: 'clue',
            title: 'Enter the starting clue',
            detail: 'Each card starts with one revealed property.',
        };
    }
    const current = advice.value;
    if (!current)
        return {
            kind: 'thinking',
            title: 'Calculating',
            detail: 'Comparing every card.',
        };

    const card = currentCard.value;
    if (card) {
        const suggestion = suggestions.value.find((s) => s.card === card);
        const title = `Guess ${card.name}`;
        if (suggestion)
            return { kind: 'guess', title, stats: guessStats(suggestion) };
        return {
            kind: 'guess',
            title,
            detail: 'Not one of the top guesses. Mark what matched if you played it.',
        };
    }
    if (current.action === 'guess') {
        const [best] = suggestions.value;
        return {
            kind: 'choose',
            title: 'Pick a card',
            detail: `The best guess on average is ${best.card.name}.`,
        };
    }
    if (current.action === 'hint') {
        const saves = Math.max(0, current.hint!.saves).toFixed(1);
        return {
            kind: 'hint',
            title: 'Use a hint',
            detail: `It saves about ${saves} attempts. With your stock, that is worth it.`,
        };
    }
    if (stock.value.attempts > 0) {
        const saves = Math.max(0, current.hint!.saves).toFixed(1);
        return {
            kind: 'wait',
            title: 'Wait for the next hint',
            detail: `Your next daily login brings a hint that saves about ${saves} attempts. The attempts you have now carry over.`,
        };
    }
    return {
        kind: 'wait',
        title: 'No attempts left',
        detail: 'Log in to the game tomorrow, then add your daily login here.',
    };
}

export function BestGuesses() {
    return (
        <ol class='flex flex-col gap-1'>
            {suggestions.value.map(({ card, solveChance, expectedLeft }) => (
                <li key={card.id}>
                    <button
                        type='button'
                        class={`option grid w-full cursor-pointer grid-cols-[2.9rem_1fr] items-center gap-[0.9rem] rounded-[6px] p-[0.35rem] text-left ${card === currentCard.value ? 'bg-white text-[#17120d]' : 'hover:bg-[#ffffff24]'}`}
                        onClick={() => showCard(card)}
                    >
                        <YgoCard card={card} />
                        <span class='min-w-0'>
                            <span class="block truncate font-['Alegreya_Variable',Georgia,serif] text-lg leading-tight font-bold">
                                {card.name}
                            </span>
                            <span
                                class='text-sm'
                                title='Average number of cards left if the guess is wrong'
                            >
                                {formatChance(solveChance)}, avg.{' '}
                                {formatLeft(expectedLeft)} left
                            </span>
                        </span>
                    </button>
                </li>
            ))}
        </ol>
    );
}

/** Buttons that finish the current step: confirm a guess, enter a hint, or move on. */
export function GuessActions({ move }: { move: Move }) {
    const card = currentCard.value;
    if (card && !solvedCard.value) {
        const matches = slots.value.filter((slot) => slot.isMatch).length;
        const noAttempts = stock.value.attempts === 0;
        return (
            <>
                <button
                    type='button'
                    class='btn btn-primary btn-lg grow'
                    disabled={noAttempts || matches === PROPERTIES.length}
                    onClick={confirmResult}
                >
                    Confirm {matches} {matches === 1 ? 'match' : 'matches'}
                </button>
                <button
                    type='button'
                    class='btn btn-success btn-lg grow'
                    disabled={noAttempts || !candidates.value.includes(card)}
                    onClick={confirmDecoded}
                >
                    Decoded!
                </button>
            </>
        );
    }

    const button = 'btn btn-primary btn-lg grow';
    if (move.kind === 'solved') {
        return (
            <button type='button' class={button} onClick={startNextChallenge}>
                Start challenge {session.value.challenge + 1}
            </button>
        );
    }
    if (move.kind === 'clue') {
        return (
            <button
                type='button'
                class={button}
                onClick={() => openHintDialog('clue')}
            >
                Enter starting clue
            </button>
        );
    }
    if (move.kind === 'choose') {
        return (
            <button
                type='button'
                class={button}
                onClick={() => showCard(suggestions.value[0].card)}
            >
                Show the best guess
            </button>
        );
    }
    if (move.kind === 'hint') {
        return (
            <button
                type='button'
                class={button}
                onClick={() => openHintDialog('hint')}
            >
                Enter the hint
            </button>
        );
    }
    if (move.kind === 'wait' && stock.value.loginsLeft > 0) {
        return (
            <button type='button' class={button} onClick={claimDailyLogin}>
                Add daily login
            </button>
        );
    }
    return null;
}
