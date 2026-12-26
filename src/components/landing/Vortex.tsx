import type { RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

const VERTEX =
    'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }';

/** The swirl of the card back: noise stretched along a logarithmic spiral. */
const FRAGMENT = `
precision highp float;
uniform vec2 size, center;
uniform vec3 tint;
uniform float time;
const float TAU = 6.2831853, PERIOD = 24.;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  float a = mod(i.x, PERIOD), b = mod(i.x + 1., PERIOD);
  return mix(mix(hash(vec2(a, i.y)), hash(vec2(b, i.y)), f.x),
             mix(hash(vec2(a, i.y + 1.)), hash(vec2(b, i.y + 1.)), f.x), f.y);
}
void main() {
  // The frame colors are muted in print and need more depth on this scale.
  float gray = dot(tint, vec3(.3, .59, .11));
  vec3 rich = clamp(mix(vec3(gray), tint, 1.35), 0., 1.);
  vec2 d = (gl_FragCoord.xy - center) / (size.y * .62) / vec2(.8, 1.);
  float r = length(d) + 1e-4;
  float turn = atan(-d.y, d.x) / TAU + .62 * log(r + .12) - time * .012;
  float n = 0., amp = .5, f = 1.;
  for (int o = 0; o < 3; o++) {
    n += amp * noise(vec2(turn * PERIOD * f, r * 2.2 * f + float(o) * 9.));
    amp *= .5; f *= 2.;
  }
  float arm = .5 + .5 * sin(TAU * turn * 3. + n * 5.);
  float t = .08 + .5 * n + .38 * arm * (.45 + n * .7);
  t = clamp(t * (1. - .35 * smoothstep(.8, 2.4, r)), 0., 1.);
  vec3 color = t < .55
    ? mix(rich * .16, rich * .82, t / .55)
    : mix(rich * .82, mix(rich, vec3(1.), .42), (t - .55) / .45);
  gl_FragColor = vec4(color * smoothstep(.1, .62, r), 1.);
}`;

/** Rendering at a lower resolution is not visible in a pattern this soft. */
const RESOLUTION = 0.6;

function toRgb(hex: string): [number, number, number] {
    const value = parseInt(hex.slice(1), 16);
    return [
        (value >> 16) / 255,
        ((value >> 8) & 255) / 255,
        (value & 255) / 255,
    ];
}

interface Props {
    /** Hex color the swirl fades to. */
    color: string;
    /** The element at the eye of the swirl. */
    eye: RefObject<HTMLElement | null>;
    /** From 0 to 1. The swirl turns faster with more of it. */
    energy: RefObject<number>;
}

/** An animated swirl in the background. Stays empty if the browser has no WebGL. */
export function Vortex({ color, eye, energy }: Props) {
    const ref = useRef<HTMLCanvasElement>(null);
    const target = useRef(toRgb(color));
    target.current = toRgb(color);

    useEffect(() => {
        const canvas = ref.current!;
        const eyeElement = eye.current!;
        const gl = canvas.getContext('webgl', {
            antialias: false,
            depth: false,
        });
        if (!gl) return;

        const program = gl.createProgram()!;
        for (const [type, source] of [
            [gl.VERTEX_SHADER, VERTEX],
            [gl.FRAGMENT_SHADER, FRAGMENT],
        ] as const) {
            const shader = gl.createShader(type)!;
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 3, -1, -1, 3]),
            gl.STATIC_DRAW,
        );
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(
            gl.getAttribLocation(program, 'p'),
            2,
            gl.FLOAT,
            false,
            0,
            0,
        );
        const [size, center, tint, time] = [
            'size',
            'center',
            'tint',
            'time',
        ].map((name) => gl.getUniformLocation(program, name));

        const shown = [...target.current];
        let frame = 0;
        let last = 0;
        let turned = 0;
        const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;

        const draw = (now: number) => {
            const seconds = Math.min(0.05, (now - last) / 1000);
            last = now;
            const fade = 1 - Math.exp(-3 * seconds);
            for (let i = 0; i < 3; i++)
                shown[i] += (target.current[i] - shown[i]) * fade;
            turned += seconds * (1 + (energy.current ?? 0) * 11);
            gl.uniform3f(tint, shown[0], shown[1], shown[2]);
            gl.uniform1f(time, turned);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            if (!isCalm) frame = requestAnimationFrame(draw);
        };
        /** Puts the eye of the swirl behind the eye element. */
        const aim = () => {
            const box = canvas.getBoundingClientRect();
            const hole = eyeElement.getBoundingClientRect();
            gl.uniform2f(
                center,
                (hole.left + hole.width / 2 - box.left) * RESOLUTION,
                (box.bottom - hole.top - hole.height / 2) * RESOLUTION,
            );
            if (isCalm) draw(0);
        };
        const resize = () => {
            const box = canvas.getBoundingClientRect();
            canvas.width = Math.max(1, box.width * RESOLUTION);
            canvas.height = Math.max(1, box.height * RESOLUTION);
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.uniform2f(size, canvas.width, canvas.height);
            aim();
        };
        const resizing = new ResizeObserver(resize);
        resizing.observe(canvas);
        // The canvas stays in place while the eye element scrolls. Scroll events do not bubble.
        addEventListener('scroll', aim, { capture: true, passive: true });
        if (!isCalm) frame = requestAnimationFrame(draw);

        return () => {
            cancelAnimationFrame(frame);
            resizing.disconnect();
            removeEventListener('scroll', aim, { capture: true });
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        };
    }, []);

    return <canvas ref={ref} class='vortex' aria-hidden='true' />;
}
