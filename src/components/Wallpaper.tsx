import { cn } from "@/lib/utils";

/** x %, y %, size rem, text */
const SYMBOLS: [number, number, number, string][] = [
  [6, 18, 1.5, "E = mc²"], [80, 12, 1.4, "∮ E·dA = q/ε₀"], [88, 48, 1.7, "∫ f(x) dx"], [4, 62, 1.3, "PV = nRT"], [70, 78, 1.5, "λ = h / p"], [28, 86, 1.3, "ΔG = ΔH − TΔS"], [52, 8, 1.2, "sin²θ + cos²θ = 1"], [92, 86, 1.6, "F = ma"],
];
const DOTS = Array.from({ length: 12 }, (_, i) => ({ left: (i * 37 + 9) % 100, top: 45 + ((i * 23) % 55), delay: -((i * 5) % 26), dur: 22 + ((i * 7) % 14) }));

/** Decorative background. "quiet" sits behind working pages, "rest" is the calm version for breaks. */
export function Wallpaper({ variant }: { variant: "landing" | "auth" | "quiet" | "focus" | "rest" }) {
  const symbols = variant === "rest" ? [] : variant === "quiet" ? SYMBOLS.slice(0, 4) : SYMBOLS;
  const dots = variant === "quiet" || variant === "rest" ? DOTS.slice(0, 5) : DOTS;
  return (
    <div className={cn("wall no-print", `wall-${variant}`)} aria-hidden>
      {variant !== "rest" && <div className="wall-grid" />}
      <span className="wall-orb a" /><span className="wall-orb b" />{variant !== "quiet" && <span className="wall-orb c" />}
      {symbols.map(([x, y, s, t], i) => <span key={t} className="wall-sym" style={{ left: `${x}%`, top: `${y}%`, fontSize: `${s}rem`, animationDelay: `${-i * 4}s` }}>{t}</span>)}
      {dots.map((d, i) => <span key={i} className="wall-dot" style={{ left: `${d.left}%`, top: `${d.top}%`, animationDelay: `${d.delay}s`, animationDuration: `${d.dur}s` }} />)}
    </div>
  );
}
