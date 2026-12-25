// Matching-list questions in the JEE Advanced format. Original; written so that a full Advanced-style paper has four per subject.
import type { QuestionSeed } from "./types";
const r = String.raw;

export const CHEMISTRY_MATCH: QuestionSeed[] = [
  {
    topic: "vsepr-and-molecular-geometry", level: 5, difficulty: "HARD", type: "MATCH", time: 180,
    statement: "Match each species in List-I with the shape made by its atoms in List-II.",
    match: { left: [r`$\text{XeF}_4$`, r`$\text{SF}_4$`, r`$\text{ClF}_3$`, r`$\text{I}_3^-$`], right: ["Linear", "T-shaped", "See-saw", "Square planar", "Trigonal pyramidal"] },
    options: [
      { text: "P→4, Q→3, R→2, S→1", correct: true, why: "Lone pairs on the central atom: 2, 1, 2 and 3." },
      { text: "P→3, Q→4, R→2, S→1", why: r`Swaps $\text{XeF}_4$ (two lone pairs) with $\text{SF}_4$ (one lone pair).` },
      { text: "P→4, Q→3, R→5, S→1", why: r`$\text{ClF}_3$ has two lone pairs, not one, so it is T-shaped.` },
      { text: "P→4, Q→2, R→3, S→1", why: r`$\text{SF}_4$ has four bonds, so it cannot be T-shaped.` },
    ],
    solution: r`Count electron pairs on the central atom.

- $\text{XeF}_4$: 4 bond pairs and 2 lone pairs. The lone pairs sit opposite each other, so the shape is square planar.
- $\text{SF}_4$: 4 bond pairs and 1 lone pair, which takes an equatorial place. The shape is a see-saw.
- $\text{ClF}_3$: 3 bond pairs and 2 equatorial lone pairs. The shape is a T.
- $\text{I}_3^-$: 2 bond pairs and 3 equatorial lone pairs. The shape is linear.

So P→4, Q→3, R→2, S→1.`,
    concept: "Shapes from bond pairs and lone pairs", formula: r`$\text{pairs} = \tfrac12(V + M - \text{charge})$, with $V$ valence electrons and $M$ single-bonded atoms`,
    whyFormula: "The number of electron pairs fixes the arrangement, and the lone pairs decide which places the atoms take.", mistakes: "Naming the arrangement of all electron pairs instead of the shape made by the atoms.",
  },
];

export const MATHEMATICS_MATCH: QuestionSeed[] = [
  {
    topic: "definite-integrals", level: 5, difficulty: "HARD", type: "MATCH", time: 240,
    statement: "Match each integral in List-I with its value in List-II.",
    match: { left: [r`$\displaystyle\int_0^{\pi/2}\sin^2x\,dx$`, r`$\displaystyle\int_0^1 xe^x\,dx$`, r`$\displaystyle\int_{-1}^{1}|x|^3\,dx$`, r`$\displaystyle\int_0^{\pi}x\sin x\,dx$`], right: [r`$\dfrac{\pi}{4}$`, r`$\dfrac12$`, r`$1$`, r`$\pi$`, r`$0$`] },
    options: [
      { text: "P→1, Q→3, R→2, S→4", correct: true, why: r`The values are $\pi/4$, 1, $1/2$ and $\pi$.` },
      { text: "P→1, Q→3, R→5, S→4", why: r`$|x|^3$ is even, so the two halves add. They do not cancel.` },
      { text: "P→4, Q→3, R→2, S→1", why: "Swaps the first and last integrals." },
      { text: "P→1, Q→2, R→3, S→4", why: "Swaps the second and third integrals." },
    ],
    solution: r`- P: by symmetry $\int_0^{\pi/2}\sin^2x\,dx = \int_0^{\pi/2}\cos^2x\,dx$, and they add to $\pi/2$. Each is $\pi/4$.
- Q: by parts, $\left[(x-1)e^x\right]_0^1 = 0-(-1) = 1$.
- R: the integrand is even, so the value is $2\int_0^1x^3\,dx = \tfrac12$.
- S: by parts, $\left[-x\cos x+\sin x\right]_0^{\pi} = \pi$.

So P→1, Q→3, R→2, S→4.`,
    concept: "Symmetry and integration by parts in definite integrals", formula: r`$\int_{-a}^{a}f = 2\int_0^a f$ for even $f$; $\int u\,dv = uv-\int v\,du$`,
    whyFormula: "Symmetry removes work before any integration; a product of unlike functions needs parts.", alt: r`For S use $x\to\pi-x$: $2I = \pi\int_0^{\pi}\sin x\,dx = 2\pi$, so $I = \pi$.`, mistakes: r`Treating $|x|^3$ as odd because $x^3$ is odd.`,
  },
  {
    topic: "limits-and-continuity", level: 5, difficulty: "HARD", type: "MATCH", time: 210,
    statement: "Match each limit in List-I with its value in List-II.",
    match: { left: [r`$\displaystyle\lim_{x\to0}\frac{1-\cos2x}{x^2}$`, r`$\displaystyle\lim_{x\to0}\frac{e^{3x}-1}{x}$`, r`$\displaystyle\lim_{x\to\infty}\left(1+\frac1x\right)^{2x}$`, r`$\displaystyle\lim_{x\to0}\frac{\tan x-\sin x}{x^3}$`], right: [r`$\dfrac12$`, r`$2$`, r`$3$`, r`$e^2$`, r`$1$`] },
    options: [
      { text: "P→2, Q→3, R→4, S→1", correct: true, why: r`The limits are 2, 3, $e^2$ and $1/2$.` },
      { text: "P→1, Q→3, R→4, S→2", why: r`$1-\cos2x = 2\sin^2x$, which gives 2, not $1/2$.` },
      { text: "P→2, Q→5, R→4, S→1", why: "The factor 3 in the exponent stays in the limit." },
      { text: "P→2, Q→3, R→5, S→1", why: r`$1^\infty$ is an indeterminate form; its value is not always 1.` },
    ],
    solution: r`- P: $1-\cos2x = 2\sin^2x$, so the limit is $2$.
- Q: $\dfrac{e^{3x}-1}{3x}\cdot3\to3$.
- R: $\left[\left(1+\tfrac1x\right)^x\right]^2\to e^2$.
- S: $\dfrac{\tan x(1-\cos x)}{x^3} = \dfrac{\tan x}{x}\cdot\dfrac{1-\cos x}{x^2}\to1\cdot\tfrac12$.

So P→2, Q→3, R→4, S→1.`,
    concept: "Standard limits", formula: r`$\dfrac{1-\cos x}{x^2}\to\dfrac12$, $\dfrac{e^x-1}{x}\to1$, $\left(1+\dfrac1x\right)^x\to e$`,
    whyFormula: "Each expression can be rewritten as a product of standard limits.", alt: r`Use series: $\tan x-\sin x = \left(x+\tfrac{x^3}{3}\right)-\left(x-\tfrac{x^3}{6}\right)+\dots = \tfrac{x^3}{2}+\dots$`, mistakes: r`Replacing $\tan x$ and $\sin x$ by $x$ in a difference, which wrongly gives 0.`,
  },
  {
    topic: "vectors", level: 5, difficulty: "HARD", type: "MATCH", time: 210,
    statement: r`Let $\vec a = \hat i+\hat j$ and $\vec b = \hat j+\hat k$. Match each quantity in List-I with its value in List-II.`,
    match: { left: [r`$\vec a\cdot\vec b$`, r`$|\vec a\times\vec b|$`, r`Angle between $\vec a$ and $\vec b$`, r`Area of the triangle with sides $\vec a$ and $\vec b$ from one vertex`], right: [r`$\dfrac{\sqrt3}{2}$`, r`$1$`, r`$\sqrt3$`, r`$\dfrac{\pi}{3}$`, r`$\dfrac{\pi}{4}$`] },
    options: [
      { text: "P→2, Q→3, R→4, S→1", correct: true, why: r`The values are 1, $\sqrt3$, $\pi/3$ and $\sqrt3/2$.` },
      { text: "P→2, Q→1, R→4, S→3", why: "The cross product gives the parallelogram; the triangle is half of it." },
      { text: "P→2, Q→3, R→5, S→1", why: r`$\cos\theta = \dfrac{1}{\sqrt2\sqrt2} = \dfrac12$, so $\theta = \pi/3$.` },
      { text: "P→3, Q→2, R→4, S→1", why: "Swaps the dot product with the size of the cross product." },
    ],
    solution: r`- P: $\vec a\cdot\vec b = 0+1+0 = 1$.
- Q: $\vec a\times\vec b = \hat i-\hat j+\hat k$, of size $\sqrt3$.
- R: $\cos\theta = \dfrac{1}{\sqrt2\cdot\sqrt2} = \dfrac12$, so $\theta = \dfrac{\pi}{3}$.
- S: half of $|\vec a\times\vec b|$, which is $\dfrac{\sqrt3}{2}$.

So P→2, Q→3, R→4, S→1.`,
    concept: "Dot and cross products and their geometric meaning", formula: r`$\vec a\cdot\vec b = ab\cos\theta$, $|\vec a\times\vec b| = ab\sin\theta$, triangle area $= \tfrac12|\vec a\times\vec b|$`,
    whyFormula: "The dot product carries the angle and the cross product carries the area.", mistakes: "Forgetting the factor one half in the triangle's area.",
  },
];
