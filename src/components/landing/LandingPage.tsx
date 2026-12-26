import { useEffect, useRef, useState } from 'preact/hooks';
import { Link } from '../../router.tsx';
import { observations, session } from '../../state.ts';
import { SpinningCard } from './SpinningCard.tsx';
import { Vortex } from './Vortex.tsx';
import './landing.css';

/** Matches the frame colors in ygo.css. */
const FRAME_COLORS: Record<string, string> = {
    normal: '#c39c55',
    effect: '#b96839',
    ritual: '#557abb',
    fusion: '#8458a0',
    synchro: '#d3d2d0',
    xyz: '#26242b',
    link: '#1a5b97',
};

/** From 0 to 1 in steps too small to see. */
const FADE_STEPS = Array.from({ length: 51 }, (_, i) => i / 50);

function FooterLink({ href, children }: { href: string; children: string }) {
    return (
        <a
            href={href}
            target='_blank'
            class='text-white underline underline-offset-3 hover:text-[#ffe9a8] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#ffe9a8]'
        >
            {children}
        </a>
    );
}

/** A spinning card in a vortex of its frame color, and the way into the decoder. */
export function LandingPage() {
    const [frame, setFrame] = useState('effect');
    const scroller = useRef<HTMLDivElement>(null);
    const eye = useRef<HTMLDivElement>(null);
    const footer = useRef<HTMLElement>(null);
    const footerShade = useRef<HTMLDivElement>(null);
    const energy = useRef(0);
    const color = FRAME_COLORS[frame.split('_')[0]] ?? '#8d8a86';
    const { challenge } = session.value;
    const hasStarted = challenge > 1 || observations.value.length > 0;

    // Without the focus, the keyboard could not scroll it.
    useEffect(() => scroller.current!.focus(), []);
    // The shade comes in with the footer and is at full strength once half of it shows.
    useEffect(() => {
        const visibility = new IntersectionObserver(
            (entries) => {
                footerShade.current!.style.opacity = String(
                    Math.min(1, entries.at(-1)!.intersectionRatio * 2),
                );
            },
            { root: scroller.current, threshold: FADE_STEPS },
        );
        visibility.observe(footer.current!);
        return () => visibility.disconnect();
    }, []);

    return (
        <div
            class='relative h-dvh bg-[color-mix(in_oklab,var(--tint)_55%,#000)] motion-safe:transition-colors motion-safe:duration-1200'
            style={{ '--tint': color }}
        >
            <Vortex color={color} eye={eye} energy={energy} />
            <div class='hero-shade' />
            {/* Keeps the footer readable. In the footer itself, it would end at the scroll bar. */}
            <div
                ref={footerShade}
                class='absolute inset-x-0 bottom-0 h-80 bg-linear-to-t from-black/80 via-black/65 to-transparent opacity-0'
            />
            {/* Scrolls on its own, because nothing can show behind the scroll bar of the page itself. */}
            <div
                ref={scroller}
                tabIndex={-1}
                class='relative h-full overflow-y-auto outline-none'
            >
                <main class='landing'>
                    <p class='hero-name'>Card Decoder Companion</p>
                    <div class='hero-copy'>
                        <h1>Which card is it?</h1>
                        <Link to='/main' class='open-link'>
                            {hasStarted
                                ? `Continue challenge ${challenge}`
                                : 'Open the decoder'}
                        </Link>
                    </div>
                    <div ref={eye} class='hero-eye'>
                        <SpinningCard
                            onChange={(card) => setFrame(card.frame)}
                            energy={energy}
                        />
                    </div>
                </main>
                <footer
                    ref={footer}
                    class='grid gap-1.5 px-[clamp(1.5rem,6vw,7rem)] py-8 text-white/90'
                >
                    <p>
                        Attribute icons and level star by{' '}
                        <FooterLink href='https://yugipedia.com/wiki/User:Falzar_FZ'>
                            Falzar FZ
                        </FooterLink>{' '}
                        on Yugipedia,{' '}
                        <FooterLink href='https://creativecommons.org/licenses/by-sa/3.0/'>
                            CC BY-SA 3.0
                        </FooterLink>
                        .
                    </p>
                    <p>
                        Card data from the{' '}
                        <FooterLink href='https://ygoprodeck.com/api-guide/'>
                            YGOPRODeck API
                        </FooterLink>
                        .
                    </p>
                    <p>
                        Loosely based on my{' '}
                        <FooterLink href='https://github.com/kaindljulian/small-world'>
                            Small World searcher
                        </FooterLink>
                        . The{' '}
                        <FooterLink href='https://github.com/kaindljulian/card-decoder'>
                            source code
                        </FooterLink>{' '}
                        of this app is on GitHub.
                    </p>
                </footer>
            </div>
        </div>
    );
}
