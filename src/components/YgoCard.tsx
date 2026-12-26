import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import levelStar from '../assets/level_star.svg';
import rankStar from '../assets/rank_star.svg';
import {
    formatValue,
    type Card,
    type LinkArrow,
    type Property,
} from '../domain/cards.ts';
import { AttributeIcon } from './Property.tsx';
import './ygo.css';

const ASSET_URL = import.meta.env.VITE_PUBLIC_ASSET_URL;

/** The full card scan or the small cropped artwork. Undefined if no bucket is set up. */
export function imageUrl(
    id: number,
    kind: 'full' | 'cropped',
): string | undefined {
    return ASSET_URL && `${ASSET_URL}/${kind}/${id}.webp`;
}

/** Cards whose image is not in the bucket, so they are requested only once. */
const missing = new Set<number>();

const ATTRIBUTE_GLOW: Record<string, string> = {
    DARK: '#6d3a9c',
    LIGHT: '#b9a24a',
    EARTH: '#7b6650',
    WATER: '#2f7fba',
    FIRE: '#c2452b',
    WIND: '#3f9455',
    DIVINE: '#b8932e',
};

function Art({
    id,
    attribute,
    large,
}: {
    id?: number;
    attribute?: string;
    large?: boolean;
}) {
    const [failedId, setFailedId] = useState<number>();
    const src =
        id === undefined ? undefined : imageUrl(id, large ? 'full' : 'cropped');
    if (!src || failedId === id || missing.has(id!)) {
        return (
            <div
                class='ygo-noart'
                style={attribute ? { '--glow': ATTRIBUTE_GLOW[attribute] } : {}}
            >
                {attribute && id !== undefined ? (
                    <AttributeIcon attribute={attribute} />
                ) : (
                    <span>?</span>
                )}
            </div>
        );
    }
    return (
        <img
            key={id}
            src={src}
            class={large ? 'is-scan' : ''}
            alt=''
            loading={large ? 'eager' : 'lazy'}
            decoding='async'
            onError={() => {
                missing.add(id!);
                setFailedId(id);
            }}
        />
    );
}

export type RenderPart = (
    property: Property,
    content: ComponentChildren,
) => ComponentChildren;

interface Props {
    /** Properties that are left out get an empty field. */
    card: Partial<Card>;
    /** Uses the sharp card scan instead of the thumbnail. */
    large?: boolean;
    /** Wraps the printed spot of each property, for example in a button. */
    part?: RenderPart;
}

function Blank({ width }: { width: number }) {
    return <span class='ygo-blank' style={{ width: `${width}cqw` }} />;
}

const EDGE_ARROWS: readonly [LinkArrow, number][] = [
    ['T', 0],
    ['R', 90],
    ['B', 180],
    ['L', 270],
];

const CORNER_ARROWS: readonly [LinkArrow, number][] = [
    ['TL', 0],
    ['TR', 90],
    ['BR', 180],
    ['BL', 270],
];

/** The eight metallic Link arrow housings around a Link Monster's artwork. */
function LinkArrows({ arrows }: { arrows?: readonly LinkArrow[] }) {
    const active = new Set(arrows);
    return (
        <svg class='ygo-arrows' viewBox='0 0 90 90' aria-hidden='true'>
            {EDGE_ARROWS.map(([dir, deg]) => {
                const isLit = active.has(dir);
                return (
                    <g
                        key={dir}
                        transform={deg ? `rotate(${deg} 45 45)` : undefined}
                    >
                        <polygon
                            points='45,1.6 34.8,6.9 55.2,6.9'
                            fill='#0007'
                        />
                        <polygon
                            points='45,1.0 35.2,6.5 38.7,5.7 45,2.6'
                            fill='#d4dce8'
                        />
                        <polygon
                            points='45,1.0 54.8,6.5 51.3,5.7 45,2.6'
                            fill='#8e98ab'
                        />
                        <polygon
                            points='35.2,6.5 54.8,6.5 51.3,5.7 38.7,5.7'
                            fill='#566073'
                        />
                        <polygon
                            points='45,1.0 35.2,6.5 54.8,6.5'
                            fill='none'
                            stroke='#101622'
                            stroke-width='0.5'
                        />
                        {isLit ? (
                            <>
                                <polygon
                                    points='45,2.6 38.7,5.7 51.3,5.7'
                                    fill='#b81406'
                                    stroke='#260705'
                                    stroke-width='0.35'
                                />
                                <polygon
                                    points='45,3.1 40.0,5.5 50.0,5.5'
                                    fill='#ee3814'
                                />
                                <polygon
                                    points='45,3.8 41.8,5.3 48.2,5.3'
                                    fill='#ff934f'
                                />
                            </>
                        ) : (
                            <>
                                <polygon
                                    points='45,2.6 38.7,5.7 51.3,5.7'
                                    fill='#09132b'
                                    stroke='#161e30'
                                    stroke-width='0.35'
                                />
                                <polygon
                                    points='45,3.2 40.3,5.4 49.7,5.4'
                                    fill='#030712'
                                />
                            </>
                        )}
                    </g>
                );
            })}
            {CORNER_ARROWS.map(([dir, deg]) => {
                const isLit = active.has(dir);
                return (
                    <g
                        key={dir}
                        transform={deg ? `rotate(${deg} 45 45)` : undefined}
                    >
                        <polygon
                            points='2.5,2.5 13.1,2.5 2.5,13.1'
                            fill='#0007'
                        />
                        <polygon
                            points='2.0,2.0 12.6,2.0 9.6,3.6 3.6,3.6'
                            fill='#d4dce8'
                        />
                        <polygon
                            points='2.0,2.0 2.0,12.6 3.6,9.6 3.6,3.6'
                            fill='#a6b0c2'
                        />
                        <polygon
                            points='12.6,2.0 2.0,12.6 3.6,9.6 9.6,3.6'
                            fill='#566073'
                        />
                        <polygon
                            points='2.0,2.0 12.6,2.0 2.0,12.6'
                            fill='none'
                            stroke='#101622'
                            stroke-width='0.5'
                        />
                        {isLit ? (
                            <>
                                <polygon
                                    points='3.6,3.6 9.6,3.6 3.6,9.6'
                                    fill='#b81406'
                                    stroke='#260705'
                                    stroke-width='0.35'
                                />
                                <polygon
                                    points='4.0,4.0 8.7,4.0 4.0,8.7'
                                    fill='#ee3814'
                                />
                                <polygon
                                    points='4.6,4.6 7.5,4.6 4.6,7.5'
                                    fill='#ff934f'
                                />
                            </>
                        ) : (
                            <>
                                <polygon
                                    points='3.6,3.6 9.6,3.6 3.6,9.6'
                                    fill='#09132b'
                                    stroke='#161e30'
                                    stroke-width='0.35'
                                />
                                <polygon
                                    points='4.2,4.2 8.2,4.2 4.2,8.2'
                                    fill='#030712'
                                />
                            </>
                        )}
                    </g>
                );
            })}
        </svg>
    );
}

/** Roughly how many characters fit in the name bar before it has to squeeze. */
const NAME_LENGTH = 16.5;

/** A monster card, with each property where a real card prints it. */
export function YgoCard({
    card,
    large,
    part = (_, content) => content,
}: Props) {
    const [base, pendulum] = (card.frame ?? '').split('_');
    const { level, type, atk, def, name = '' } = card;
    const isLink = base === 'link';
    const isRank = base === 'xyz';

    return (
        <div
            class='ygo'
            data-frame={base}
            data-pendulum={pendulum ? '' : undefined}
        >
            <div class='ygo-body' />
            <div class='ygo-name'>
                <span>
                    <span
                        style={{
                            '--squeeze': Math.min(1, NAME_LENGTH / name.length),
                        }}
                    >
                        {name}
                    </span>
                </span>
                {card.attribute ? (
                    part(
                        'attribute',
                        <AttributeIcon
                            attribute={card.attribute}
                            class='ygo-attribute'
                        />,
                    )
                ) : (
                    <span class='ygo-attribute ygo-blank' />
                )}
            </div>
            {level === undefined && !isLink && (
                <div
                    class={`ygo-level ygo-blank ${isRank ? 'is-rank' : ''}`}
                    style={{ width: '25.2cqw' }}
                />
            )}
            {level !== undefined && !isLink && (
                <div
                    class={`ygo-level ${isRank ? 'is-rank' : ''}`}
                    style={{
                        width: `${level * 6.3}cqw`,
                        backgroundImage: `url("${isRank ? rankStar : levelStar}")`,
                    }}
                >
                    {part('level', null)}
                </div>
            )}
            <div class='ygo-art'>
                <Art id={card.id} attribute={card.attribute} large={large} />
            </div>
            {isLink && <LinkArrows arrows={card.arrows} />}
            {pendulum && <div class='ygo-scale' />}
            <div class='ygo-box'>
                <div class='ygo-type'>
                    [{type ? part('type', type) : <Blank width={24} />}/
                    {base ? (
                        part('frame', formatValue('frame', card.frame!))
                    ) : (
                        <Blank width={20} />
                    )}
                    ]
                </div>
                <div class='ygo-text' />
                <div class='ygo-stats'>
                    {part(
                        'atk',
                        <span>
                            ATK/
                            {atk === undefined ? (
                                <Blank width={13} />
                            ) : (
                                formatValue('atk', atk)
                            )}
                        </span>,
                    )}
                    {isLink
                        ? part(
                              'level',
                              <span>LINK-{level ?? <Blank width={5} />}</span>,
                          )
                        : part(
                              'def',
                              <span>
                                  DEF/
                                  {def === undefined ? (
                                      <Blank width={13} />
                                  ) : (
                                      formatValue('def', def)
                                  )}
                              </span>,
                          )}
                </div>
            </div>
        </div>
    );
}
