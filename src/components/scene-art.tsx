/**
 * Original illustrations for the stories, drawn as SVG from a small
 * description: a backdrop, who is in the scene and what the kite is doing.
 * No image files, and nothing copied from an existing franchise.
 */
import type { Art } from "@/lib/content/schema";

const RIBBONS: Record<string, string> = { red: "#e5484d", blue: "#3b82f6", yellow: "#f5c518" };
const NIGHT = new Set(["night"]);

type Sky = { top: string; bottom: string; ground: string; groundDark: string };

const SKIES: Record<Art["backdrop"], Sky> = {
  meadow: { top: "#bfe3f0", bottom: "#fdf6e3", ground: "#8fc98a", groundDark: "#6fb174" },
  crossroads: { top: "#c9e6d8", bottom: "#fdf6e3", ground: "#86bd7f", groundDark: "#5f9d68" },
  river: { top: "#bfe3f0", bottom: "#eaf6f4", ground: "#93c98f", groundDark: "#6fb174" },
  hill: { top: "#a9d8f0", bottom: "#fff3d6", ground: "#9bcf87", groundDark: "#74b56d" },
  oak: { top: "#f7c59f", bottom: "#fde8c9", ground: "#8cbf7c", groundDark: "#69a266" },
  night: { top: "#1f1d3a", bottom: "#3b3566", ground: "#2f4f4a", groundDark: "#24403c" },
};

function Backdrop({ kind }: { kind: Art["backdrop"] }) {
  const sky = SKIES[kind];
  return (
    <>
      <defs>
        <linearGradient id={`sky-${kind}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky.top} />
          <stop offset="1" stopColor={sky.bottom} />
        </linearGradient>
      </defs>
      <rect width="800" height="450" fill={`url(#sky-${kind})`} />

      {kind === "night" ? (
        <>
          {[
            [70, 60], [150, 120], [240, 50], [330, 110], [420, 40], [500, 130], [690, 150], [740, 60], [50, 170], [600, 40],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.6 : 1.6} fill="#fff8dc" opacity={0.9} />
          ))}
          <circle cx="640" cy="110" r="54" fill="#fdf0cc" />
          <circle cx="640" cy="110" r="74" fill="#fdf0cc" opacity="0.18" />
          <circle cx="622" cy="96" r="9" fill="#f3dfa6" />
          <circle cx="658" cy="126" r="6" fill="#f3dfa6" />
        </>
      ) : (
        <>
          <circle cx={kind === "oak" ? 120 : 690} cy={kind === "oak" ? 150 : 80} r="38" fill={kind === "oak" ? "#f59e6b" : "#fbd768"} />
          <g fill="#ffffff" opacity="0.85">
            <ellipse cx="170" cy="80" rx="54" ry="18" />
            <ellipse cx="210" cy="68" rx="38" ry="16" />
            <ellipse cx="520" cy="60" rx="46" ry="15" />
          </g>
        </>
      )}

      {/* Far hills */}
      <path d="M0 300 Q150 220 320 290 T640 270 T800 290 V450 H0z" fill={sky.groundDark} opacity="0.75" />

      {kind === "hill" ? <path d="M180 450 Q420 120 700 450z" fill={sky.groundDark} /> : null}

      {/* Ground */}
      <path d="M0 340 Q200 300 400 335 T800 325 V450 H0z" fill={sky.ground} />

      {kind === "meadow" ? (
        <g>
          {[[90, 380], [180, 410], [520, 395], [640, 372], [720, 415], [330, 420]].map(([x, y], i) => (
            <g key={i}>
              <path d={`M${x} ${y} v-16`} stroke="#4f8f5b" strokeWidth="3" strokeLinecap="round" />
              <circle cx={x} cy={y - 20} r="6" fill={["#f6c453", "#f4a3b5", "#ffffff"][i % 3]} />
            </g>
          ))}
        </g>
      ) : null}

      {kind === "crossroads" ? (
        <g>
          <path d="M400 450 Q380 380 250 345 Q200 332 140 330" fill="none" stroke="#e6cfa3" strokeWidth="34" strokeLinecap="round" />
          <path d="M400 450 Q430 380 560 330 Q620 310 680 285" fill="none" stroke="#e6cfa3" strokeWidth="34" strokeLinecap="round" />
          <path d="M40 330 q40 -14 90 -4 q30 8 10 18 q-60 10 -100 -14z" fill="#7cc4e0" />
          <path d="M610 300 Q690 200 780 300z" fill="#74b56d" />
          {[60, 130, 700, 760].map((x, i) => (
            <g key={x}>
              <rect x={x - 6} y={250 - (i % 2) * 14} width="12" height="80" rx="4" fill="#7a5a3c" />
              <ellipse cx={x} cy={236 - (i % 2) * 14} rx="38" ry="46" fill="#4f8f5b" />
            </g>
          ))}
          <rect x="394" y="330" width="10" height="70" rx="3" fill="#7a5a3c" />
          <path d="M404 338 h-60 l-14 12 l14 12 h60z" fill="#f3e2b8" stroke="#7a5a3c" strokeWidth="3" />
          <path d="M394 366 h60 l14 12 l-14 12 h-60z" fill="#f3e2b8" stroke="#7a5a3c" strokeWidth="3" />
        </g>
      ) : null}

      {kind === "river" ? (
        <g>
          <path d="M0 404 Q200 388 400 406 T800 396 V450 H0z" fill="#7cc4e0" />
          <g fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.7">
            <path d="M80 428 q16 -10 32 0 t32 0" />
            <path d="M330 436 q16 -10 32 0 t32 0" />
            <path d="M600 426 q16 -10 32 0 t32 0" />
          </g>
          <g>
            <rect x="560" y="384" width="170" height="16" rx="8" fill="#a9794f" />
            <rect x="572" y="372" width="170" height="16" rx="8" fill="#b98858" />
            <rect x="584" y="360" width="170" height="16" rx="8" fill="#a9794f" />
          </g>
          {[40, 70, 740].map((x) => (
            <path key={x} d={`M${x} 404 q-6 -40 4 -70`} fill="none" stroke="#4f8f5b" strokeWidth="5" strokeLinecap="round" />
          ))}
        </g>
      ) : null}

      {kind === "hill" ? (
        <g>
          <path d="M620 300 l22 -50 l22 50z" fill="#3f7d5a" />
          <rect x="638" y="298" width="8" height="18" fill="#7a5a3c" />
          <path d="M60 330 q30 -20 70 -6" fill="none" stroke="#e6cfa3" strokeWidth="10" strokeLinecap="round" />
        </g>
      ) : null}

      {kind === "oak" ? (
        <g>
          <path d="M560 360 q-10 -90 -4 -150 h56 q8 60 -2 150z" fill="#7a5a3c" />
          <path d="M572 250 q-40 -20 -60 -50" fill="none" stroke="#7a5a3c" strokeWidth="14" strokeLinecap="round" />
          <ellipse cx="590" cy="150" rx="150" ry="100" fill="#4f8f5b" />
          <ellipse cx="500" cy="180" rx="80" ry="60" fill="#5fa068" />
          <ellipse cx="680" cy="190" rx="80" ry="56" fill="#5fa068" />
          <ellipse cx="590" cy="110" rx="90" ry="56" fill="#69ab70" />
        </g>
      ) : null}
    </>
  );
}

function Tavi({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="62" rx="70" ry="9" fill="#000" opacity="0.12" />
      {[-42, -18, 16, 40].map((leg) => (
        <rect key={leg} x={leg - 9} y="20" width="18" height="40" rx="8" fill="#2f2d3d" />
      ))}
      <clipPath id="tavi-body">
        <ellipse cx="0" cy="8" rx="66" ry="40" />
      </clipPath>
      <ellipse cx="0" cy="8" rx="66" ry="40" fill="#34323f" />
      {/* The white saddle of a Malayan tapir: the middle of the body, cut to its outline. */}
      <ellipse cx="-16" cy="6" rx="44" ry="52" fill="#f4f0e6" clipPath="url(#tavi-body)" />
      <ellipse cx="62" cy="-12" rx="34" ry="28" fill="#34323f" />
      <path d="M84 -14 q30 2 26 30 q-4 12 -14 4 q4 -16 -16 -12z" fill="#34323f" />
      <ellipse cx="46" cy="-38" rx="9" ry="12" fill="#34323f" />
      <ellipse cx="46" cy="-42" rx="4" ry="5" fill="#f4f0e6" />
      <circle cx="72" cy="-18" r="5" fill="#fff" />
      <circle cx="73" cy="-18" r="2.6" fill="#16151f" />
      <path d="M70 0 q8 6 16 2" fill="none" stroke="#f4f0e6" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
}

function Pim({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="62" rx="40" ry="7" fill="#000" opacity="0.12" />
      <path d="M22 40 q50 10 44 -28" fill="none" stroke="#8a5a3b" strokeWidth="16" strokeLinecap="round" />
      <ellipse cx="0" cy="14" rx="30" ry="46" fill="#9c6b45" />
      <ellipse cx="0" cy="22" rx="18" ry="32" fill="#e9cfae" />
      <circle cx="0" cy="-40" r="26" fill="#9c6b45" />
      <circle cx="-20" cy="-60" r="7" fill="#8a5a3b" />
      <circle cx="20" cy="-60" r="7" fill="#8a5a3b" />
      <ellipse cx="0" cy="-32" rx="15" ry="11" fill="#e9cfae" />
      <circle cx="-9" cy="-46" r="3.4" fill="#16151f" />
      <circle cx="9" cy="-46" r="3.4" fill="#16151f" />
      <ellipse cx="0" cy="-36" rx="4.5" ry="3.2" fill="#3d2a1e" />
      <path d="M-6 -28 q6 6 12 0" fill="none" stroke="#3d2a1e" strokeWidth="2" strokeLinecap="round" />
      <g stroke="#3d2a1e" strokeWidth="1.4" strokeLinecap="round">
        <path d="M-12 -32 h-14 M-12 -29 l-13 4 M12 -32 h14 M12 -29 l13 4" />
      </g>
      <ellipse cx="-26" cy="10" rx="8" ry="16" fill="#8a5a3b" transform="rotate(18 -26 10)" />
      <ellipse cx="26" cy="10" rx="8" ry="16" fill="#8a5a3b" transform="rotate(-18 26 10)" />
      <ellipse cx="-12" cy="58" rx="12" ry="6" fill="#8a5a3b" />
      <ellipse cx="12" cy="58" rx="12" ry="6" fill="#8a5a3b" />
    </g>
  );
}

function Ula({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="62" rx="36" ry="7" fill="#000" opacity="0.12" />
      <path d="M-30 -52 l8 -20 l14 16z M30 -52 l-8 -20 l-14 16z" fill="#7b6aa8" />
      <ellipse cx="0" cy="6" rx="40" ry="54" fill="#8f7dbd" />
      <ellipse cx="0" cy="22" rx="24" ry="32" fill="#e8e0f5" />
      <g fill="none" stroke="#b9a9dd" strokeWidth="2.4" strokeLinecap="round">
        <path d="M-10 8 q5 6 10 0 M0 8 q5 6 10 0 M-12 22 q6 6 12 0 M0 22 q6 6 12 0 M-8 36 q4 5 8 0 M0 36 q4 5 8 0" />
      </g>
      <ellipse cx="-36" cy="8" rx="12" ry="30" fill="#7b6aa8" transform="rotate(10 -36 8)" />
      <ellipse cx="36" cy="8" rx="12" ry="30" fill="#7b6aa8" transform="rotate(-10 36 8)" />
      <circle cx="-16" cy="-24" r="16" fill="#fff8e7" />
      <circle cx="16" cy="-24" r="16" fill="#fff8e7" />
      <circle cx="-15" cy="-24" r="7" fill="#16151f" />
      <circle cx="15" cy="-24" r="7" fill="#16151f" />
      <circle cx="-13" cy="-27" r="2.2" fill="#fff" />
      <circle cx="17" cy="-27" r="2.2" fill="#fff" />
      <path d="M-6 -12 l6 12 l6 -12z" fill="#f2a541" />
      <path d="M-14 58 v6 M-8 58 v6 M8 58 v6 M14 58 v6" stroke="#f2a541" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

const CHARACTERS = { tavi: Tavi, pim: Pim, ula: Ula } as const;

function Kite({ state, ribbon, anchor }: { state: Art["kite"]; ribbon: string; anchor: { x: number; y: number } }) {
  if (state === "none") return null;
  const spot = {
    held: { x: anchor.x + 96, y: anchor.y - 96, tilt: -18 },
    flying: { x: 520, y: 96, tilt: 12 },
    stuck: { x: 560, y: 142, tilt: 48 },
    free: { x: 360, y: 92, tilt: -10 },
  }[state];
  const hand = { x: anchor.x + 60, y: anchor.y - 6 };
  return (
    <g>
      {state !== "stuck" ? (
        <path
          d={`M${hand.x} ${hand.y} Q${(hand.x + spot.x) / 2 + 40} ${(hand.y + spot.y) / 2 + 50} ${spot.x} ${spot.y + 26}`}
          fill="none"
          stroke="#f4f0e6"
          strokeWidth="2"
          opacity="0.9"
        />
      ) : null}
      {/* The animation sits on an inner group: a CSS transform would replace the position set here. */}
      <g transform={`translate(${spot.x} ${spot.y}) rotate(${spot.tilt})`}>
        <g className={state === "flying" || state === "free" ? "animate-float" : undefined}>
        <path d="M0 26 q-14 26 -4 52 q8 18 -6 40" fill="none" stroke={ribbon} strokeWidth="7" strokeLinecap="round" />
        <path d="M10 -40 a42 42 0 1 0 0 80 a32 32 0 1 1 0 -80z" fill="#fdf0cc" stroke="#e7c873" strokeWidth="3" />
        <circle cx="-16" cy="-6" r="3" fill="#26233a" />
        <path d="M-22 10 q8 8 16 2" fill="none" stroke="#26233a" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      </g>
    </g>
  );
}

export function SceneArt({
  art,
  flags = {},
  label,
  className = "",
}: {
  art: Art;
  flags?: Record<string, string>;
  /** Read by screen readers in place of the picture. */
  label: string;
  className?: string;
}) {
  const present = art.characters.filter((id): id is keyof typeof CHARACTERS => id in CHARACTERS);
  const slots = { 1: [330], 2: [250, 470], 3: [180, 380, 560] }[present.length as 1 | 2 | 3] ?? [];
  // By the river everyone stands a little higher, on the bank.
  const ground = art.backdrop === "river" ? 322 : 335;
  // On the hill and by the oak the owl sits a little higher than the others.
  const lift = (id: string) => (id === "ula" && (art.backdrop === "hill" || art.backdrop === "oak") ? 26 : 0);
  const taviX = slots[present.indexOf("tavi")] ?? 330;
  const ribbon = RIBBONS[flags.ribbon ?? ""] ?? "#f4a3b5";

  return (
    <svg viewBox="0 0 800 450" role="img" aria-label={label} className={className} preserveAspectRatio="xMidYMid slice">
      <Backdrop kind={art.backdrop} />
      {art.kite === "stuck" ? <Kite state="stuck" ribbon={ribbon} anchor={{ x: taviX, y: ground }} /> : null}
      {present.map((id, index) => {
        const Character = CHARACTERS[id];
        return <Character key={id} x={slots[index]} y={ground - lift(id)} />;
      })}
      {art.kite !== "stuck" ? <Kite state={art.kite} ribbon={ribbon} anchor={{ x: taviX, y: ground }} /> : null}
      {NIGHT.has(art.backdrop) ? <rect width="800" height="450" fill="#1f1d3a" opacity="0.12" /> : null}
    </svg>
  );
}
