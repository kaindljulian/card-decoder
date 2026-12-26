import type { RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Card } from '../../domain/cards.ts';
import { catalog } from '../../state.ts';
import { imageUrl, YgoCard } from '../YgoCard.tsx';

/** Degrees per second while the card shows its front. It never stands still. */
const DRIFT = 11;
/** The front comes to rest this far before it faces the viewer, then drifts past. */
const REST_ANGLE = -17;
const REST_SECONDS = 3;
const SPIN_SECONDS = 2.65;
/** The first card only turns over from its back, which is half as far. */
const ENTRANCE_SECONDS = 1.9;
/** Degrees per second at which the lift and lean are at their full size. */
const FULL_SPEED = 530;
/** How many cards without an image to pass over before one spins with its placeholder. */
const MAX_DRAWS = 12;

/** Goes from 0 to 1, speeding up from rest and taking longer to slow down again. */
const ease = (t: number) => t ** 3 * (20 - 45 * t + 36 * t ** 2 - 10 * t ** 3);
/** The slope of `ease`. */
const easeSpeed = (t: number) => 60 * t ** 2 * (1 - t) ** 3;

/**
 * The motion of the spinning card. The angle and its speed never jump, because a spin
 * is added on top of the slow drift and starts and ends with no speed of its own.
 */
class Spin {
    /** In degrees. 0 is the front, 180 the back. */
    angle = 180;
    /** Degrees per second. */
    speed = DRIFT;
    private phase: 'rest' | 'spin' = 'rest';
    private elapsed = 0;
    private duration = Infinity;
    private from = 180;
    private distance = 0;

    enter() {
        this.turnTo(this.turn * 360 + REST_ANGLE, ENTRANCE_SECONDS);
    }

    start() {
        if (this.phase === 'spin') return;
        this.turnTo((this.turn + 1) * 360 + REST_ANGLE, SPIN_SECONDS);
    }

    private turnTo(end: number, seconds: number) {
        this.phase = 'spin';
        this.elapsed = 0;
        this.from = this.angle;
        this.duration = seconds;
        this.distance = end - this.from - DRIFT * this.duration;
    }

    advance(seconds: number) {
        this.elapsed += seconds;
        if (this.elapsed >= this.duration) {
            // The new phase takes over the time that is left, so no frame is lost.
            const late = this.elapsed - this.duration;
            this.angle = this.from + this.distance + DRIFT * this.duration;
            if (this.phase === 'rest') {
                this.start();
            } else {
                this.phase = 'rest';
                this.from = this.angle;
                this.distance = 0;
                this.duration = REST_SECONDS;
            }
            this.elapsed = late;
        }
        const t = this.elapsed / this.duration;
        this.angle = this.from + DRIFT * this.elapsed + this.distance * ease(t);
        this.speed = DRIFT + (this.distance / this.duration) * easeSpeed(t);
    }

    /** Goes up by one each time the back faces the viewer. */
    get turn() {
        return Math.floor((this.angle + 180) / 360);
    }
}

/** Picks a random card and loads its image. */
async function drawCard(cards: readonly Card[]): Promise<Card> {
    let card = cards[0];
    for (let i = 0; i < MAX_DRAWS; i++) {
        card = cards[Math.floor(Math.random() * cards.length)];
        const src = imageUrl(card.id, 'full');
        if (!src) return card;
        const image = new Image();
        image.src = src;
        if (
            await image.decode().then(
                () => true,
                () => false,
            )
        )
            return card;
    }
    return card;
}

interface Props {
    /** Called while the card shows its back, right before `card` comes around. */
    onChange: (card: Card) => void;
    /** Kept up to date with how fast the card spins, from 0 to 1. */
    energy: RefObject<number>;
}

/** A card that spins and is another random one each time its front comes around. A click starts the next spin early. */
export function SpinningCard({ onChange, energy }: Props) {
    const cards = catalog.value?.cards;
    // One front is on show. The other already holds the next card, so the swap costs nothing.
    const [fronts, setFronts] = useState<(Card | null)[]>([null, null]);
    const root = useRef<HTMLDivElement>(null);
    const body = useRef<HTMLDivElement>(null);
    const shadow = useRef<HTMLDivElement>(null);
    const spin = useRef(new Spin());

    useEffect(() => {
        if (!cards?.length) return;
        const motion = spin.current;
        // Held here, because the refs are already empty when the page is left mid-spin.
        const [stage, card, shade] = [
            root.current!,
            body.current!,
            shadow.current!,
        ];
        const faces = [...card.querySelectorAll<HTMLElement>('.is-front')];
        const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
        let isStale = false;
        let shown = 1;
        let next: Card | null = null;

        const prepareNext = async () => {
            const drawn = await drawCard(cards);
            if (isStale) return;
            const hidden = 1 - shown;
            setFronts((list) =>
                list.map((old, i) => (i === hidden ? drawn : old)),
            );
            next = drawn;
        };
        /** Without a next card, for example on a slow connection, the same one comes around again. */
        const showNext = () => {
            if (!next) return;
            shown = 1 - shown;
            faces.forEach(
                (face, i) => (face.style.opacity = i === shown ? '1' : '0'),
            );
            onChange(next);
            next = null;
            if (!isStill) void prepareNext();
        };

        let frame = 0;
        let last = 0;
        let time = 0;
        let { turn } = motion;

        const step = (now: number) => {
            // After a pause, for example in a hidden tab, the spin goes on where it was.
            const seconds = last ? Math.min(0.05, (now - last) / 1000) : 0;
            last = now;
            time += seconds;
            motion.advance(seconds);

            if (motion.turn !== turn) {
                turn = motion.turn;
                showNext();
            }

            const power = Math.min(1, motion.speed / FULL_SPEED);
            energy.current = power;
            const facing = Math.cos((motion.angle * Math.PI) / 180);
            const lift = Math.sin(time * 1.1) * 7 - power * 26;
            const tilt = Math.sin(time * 0.8) * 3.5 - power * 5;
            const lean = Math.sin(time * 0.55) * 1.2 + power * 7;
            card.style.transform = `translateY(${lift}px) scale(${1 + power * 0.05}) rotateZ(${lean}deg) rotateX(${tilt}deg) rotateY(${motion.angle % 360}deg)`;
            // The light stays in place, so it crosses the card as the card turns.
            const angle = ((motion.angle + 180) % 360) - 180;
            stage.style.setProperty('--shine', `${angle * 3.2}%`);
            shade.style.transform = `translateY(${-lift * 0.6}px) scaleX(${0.2 + 0.8 * Math.abs(facing)})`;
            frame = requestAnimationFrame(step);
        };

        // Off screen, there is nothing to spin.
        const visibility = new IntersectionObserver(([entry]) => {
            cancelAnimationFrame(frame);
            last = 0;
            if (entry.isIntersecting) frame = requestAnimationFrame(step);
        });

        void prepareNext().then(() => {
            if (isStale) return;
            showNext();
            if (isStill) {
                card.style.transform = 'rotateY(-14deg)';
                return;
            }
            // The first card comes in by turning over from its back.
            motion.enter();
            visibility.observe(stage);
        });
        return () => {
            isStale = true;
            cancelAnimationFrame(frame);
            visibility.disconnect();
        };
    }, [cards]);

    return (
        <div
            ref={root}
            class='card3d is-spinning'
            aria-hidden='true'
            onClick={() => spin.current.start()}
        >
            <div ref={shadow} class='spin-shadow' />
            <div ref={body} class='card3d-body'>
                {fronts.map((card, i) => (
                    <div key={i} class='card3d-face is-front'>
                        {card && <YgoCard card={card} large />}
                        <div class='spin-shine' />
                    </div>
                ))}
                <div class='card3d-face is-back card-back' />
                {[-1.8, -0.9, 0, 0.9, 1.8].map((z) => (
                    <div
                        key={z}
                        class='card3d-layer'
                        style={{ transform: `translateZ(${z}px)` }}
                    />
                ))}
                <div class='card3d-edge is-left' />
                <div class='card3d-edge is-right' />
            </div>
        </div>
    );
}
