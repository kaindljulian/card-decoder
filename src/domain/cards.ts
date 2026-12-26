import type { SolverTable } from '../solver/solver.ts';

/** The six properties the event compares, in the order the game lists them. */
export const PROPERTIES = [
    'frame',
    'attribute',
    'level',
    'type',
    'atk',
    'def',
] as const;

export type Property = (typeof PROPERTIES)[number];
export type LinkArrow = 'TL' | 'T' | 'TR' | 'L' | 'R' | 'BL' | 'B' | 'BR';

/** A stat printed as "?" on the card. */
const UNKNOWN_STAT = -1;

export interface Card {
    id: number;
    name: string;
    frame: string;
    attribute: string;
    /** Level, Rank or Link Rating. The event treats them as one property. */
    level: number;
    type: string;
    atk: number;
    /** Null for Link monsters. */
    def: number | null;
    /** Active Link arrows for Link monsters. */
    arrows?: readonly LinkArrow[];
}

export type PropertyValue = Card[Property];

export const PROPERTY_LABELS: Record<Property, string> = {
    frame: 'Frame',
    attribute: 'Attribute',
    level: 'Lv/Rank/Link',
    type: 'Type',
    atk: 'ATK',
    def: 'DEF',
};

export function formatValue(property: Property, value: PropertyValue): string {
    if (value === null) return '–';
    if (property === 'frame') {
        return String(value)
            .split('_')
            .map((word) => word[0].toUpperCase() + word.slice(1))
            .join(' ');
    }
    if ((property === 'atk' || property === 'def') && value === UNKNOWN_STAT)
        return '?';
    return String(value);
}

/** Distinct values of a property, in a sensible order for a dropdown. */
export function distinctValues(
    cards: readonly Card[],
    property: Property,
): PropertyValue[] {
    return [...new Set(cards.map((card) => card[property]))].sort((a, b) =>
        typeof a === 'string' && typeof b === 'string'
            ? a.localeCompare(b, 'en')
            : Number(a ?? -2) - Number(b ?? -2),
    );
}

/** Splits one CSV line. Only names are ever quoted, and no field spans lines. */
function splitLine(line: string): string[] {
    if (!line.includes('"')) return line.split(',');

    const fields: string[] = [];
    let field = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            if (quoted && line[i + 1] === '"') {
                field += '"';
                i++;
            } else {
                quoted = !quoted;
            }
        } else if (char === ',' && !quoted) {
            fields.push(field);
            field = '';
        } else {
            field += char;
        }
    }
    fields.push(field);
    return fields;
}

/** Parses the monster CSV and keeps the cards that exist in Master Duel. */
export function parseCards(csv: string): Card[] {
    const [header, ...lines] = csv.trimEnd().split('\n');
    const col = Object.fromEntries(
        header.split(',').map((name, i) => [name, i]),
    );

    const cards: Card[] = [];
    for (const line of lines) {
        const fields = splitLine(line);
        if (fields[col.md] !== '1') continue;
        const card: Card = {
            id: Number(fields[col.id]),
            name: fields[col.name],
            frame: fields[col.frame],
            attribute: fields[col.attribute],
            level: Number(fields[col.level]),
            type: fields[col.type],
            atk: Number(fields[col.atk]),
            def: fields[col.def] === '' ? null : Number(fields[col.def]),
        };
        if (fields[col.arrows])
            card.arrows = fields[col.arrows].split(' ') as LinkArrow[];
        cards.push(card);
    }
    return cards;
}

export interface CardIndex {
    cards: Card[];
    byId: Map<number, Card>;
    /** Cards that share all six properties count as one target. */
    groups: Card[][];
    /** Group index of each card, by card id. */
    groupOf: Map<number, number>;
    /** The groups as small integer codes, for the solver. */
    table: SolverTable;
}

export function buildCardIndex(cards: Card[]): CardIndex {
    const byId = new Map<number, Card>();
    const groups: Card[][] = [];
    const groupOf = new Map<number, number>();
    const groupByKey = new Map<string, number>();

    for (const card of cards) {
        byId.set(card.id, card);
        const key = PROPERTIES.map((property) => card[property]).join('|');
        let index = groupByKey.get(key);
        if (index === undefined) {
            index = groups.length;
            groupByKey.set(key, index);
            groups.push([]);
        }
        groups[index].push(card);
        groupOf.set(card.id, index);
    }

    const columns = PROPERTIES.map((property) => {
        const codes = new Map<PropertyValue, number>();
        return Uint8Array.from(groups, ([card]) => {
            const value = card[property];
            let code = codes.get(value);
            if (code === undefined) {
                code = codes.size;
                if (code > 255)
                    throw new Error(`Too many distinct ${property} values`);
                codes.set(value, code);
            }
            return code;
        });
    });

    return {
        cards,
        byId,
        groups,
        groupOf,
        table: {
            columns,
            weights: Uint16Array.from(groups, (group) => group.length),
        },
    };
}
