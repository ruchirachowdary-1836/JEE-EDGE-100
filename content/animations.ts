import type { AnimationSeed } from "./types";
import { EXAMPLES, MORE_ANIMATIONS } from "./animations-more";

// Lesson text for each interactive simulation. The simulation code lives in
// src/components/studio/sims/* and is looked up by `key`.

const FIRST: AnimationSeed[] = [
  {
    key: "projectile", title: "Projectile motion", subject: "physics", chapter: "kinematics", topic: "projectile-motion",
    intro: "Launch a ball and watch its velocity split into a constant horizontal part and a vertical part that changes steadily under gravity.",
    steps: [
      { title: "Launch", body: "The initial velocity $u$ is resolved into $u\\cos\\theta$ (horizontal) and $u\\sin\\theta$ (vertical)." },
      { title: "Rising", body: "Gravity reduces $v_y$ by $g$ every second. $v_x$ is unchanged — notice the horizontal arrow keeps its length." },
      { title: "Top of the path", body: "$v_y = 0$ at $t = T/2$. The ball still moves horizontally with speed $u\\cos\\theta$." },
      { title: "Falling", body: "$v_y$ grows downward. By symmetry, the ball lands with the same speed it was launched with." },
      { title: "Landing", body: "Total time $T = 2u\\sin\\theta/g$, range $R = u^2\\sin2\\theta/g$. Try $\\theta$ and $90^\\circ-\\theta$: same range!" },
    ],
    math: "$x = u\\cos\\theta\\,t$, $y = u\\sin\\theta\\,t - \\tfrac12gt^2$. Eliminating $t$ gives the parabola $y = x\\tan\\theta - \\dfrac{gx^2}{2u^2\\cos^2\\theta}$.",
    realLife: "Basketball shots, water fountains, long jump take-off angle, and supply drops from aircraft.",
    jee: "Expect ratio questions (complementary angles), projection from heights, and extracting $u, \\theta$ from a trajectory equation.",
  },
  {
    key: "shm", title: "Simple harmonic motion as a projection", subject: "physics", chapter: "oscillations-and-waves", topic: "simple-harmonic-motion",
    intro: "A point moving uniformly on a circle casts a shadow on the diameter. The shadow performs simple harmonic motion.",
    steps: [
      { title: "Reference circle", body: "A point moves round a circle of radius $A$ with angular speed $\\omega$." },
      { title: "The shadow", body: "Its projection on the horizontal diameter is $x = A\\cos(\\omega t + \\phi)$ — SHM." },
      { title: "Velocity", body: "The shadow moves fastest through the centre ($A\\omega$) and stops momentarily at the ends." },
      { title: "Acceleration", body: "Centripetal acceleration $A\\omega^2$ projects to $a = -\\omega^2x$: always toward the mean position (the centre of the motion), largest at the ends." },
    ],
    math: "$x = A\\cos(\\omega t+\\phi)$, $v = -A\\omega\\sin(\\omega t+\\phi)$, $a = -\\omega^2 x$, $T = 2\\pi/\\omega$.",
    realLife: "Pendulum clocks, car suspensions, vibrating guitar strings (each point), and AC voltages.",
    jee: "Phase/time questions (e.g. time to go from $A/2$ to $A$) are fastest with the reference circle.",
  },
  {
    key: "efield", title: "Electric field of point charges", subject: "physics", chapter: "electrostatics",
    intro: "Place positive and negative charges and see the field-line pattern and field vectors they create.",
    steps: [
      { title: "Single charge", body: "Field lines start on positive charges and end on negative charges, spreading radially." },
      { title: "Dipole", body: "Equal and opposite charges: lines curve from + to −; the field between them is strong." },
      { title: "Like charges", body: "Two positive charges: a neutral point appears midway where the fields cancel." },
      { title: "Superposition", body: "The net field at any point is the vector sum of the fields of each charge." },
    ],
    math: "$\\vec E = \\sum_i \\dfrac{kq_i}{r_i^2}\\hat r_i$, $k = 9\\times10^9\\,\\text{N m}^2\\text{C}^{-2}$. Field lines never cross.",
    realLife: "Electrostatic precipitators, photocopiers, and the shielding inside a car during lightning.",
    jee: "Neutral-point location for two charges, dipole field on axis and equator, and superposition on polygons.",
  },
  {
    key: "wave", title: "Travelling and standing waves", subject: "physics", chapter: "oscillations-and-waves",
    intro: "Watch a transverse wave travel along a string and see how two opposite waves combine into a standing wave.",
    steps: [
      { title: "Travelling wave", body: "$y = A\\sin(kx - \\omega t)$: the shape moves right with speed $v = \\omega/k$." },
      { title: "Particles only oscillate", body: "Each point moves up and down; energy travels, matter does not." },
      { title: "Superposition", body: "Add an identical wave moving left." },
      { title: "Standing wave", body: "$y = 2A\\sin kx\\cos\\omega t$: nodes never move, antinodes have amplitude $2A$." },
    ],
    math: "$v = f\\lambda = \\omega/k$; standing wave nodes are spaced $\\lambda/2$ apart.",
    realLife: "Musical instruments, microwave ovens (standing-wave hot spots) and seismic waves.",
    jee: "Harmonics in strings and pipes, wave equation identification, beats and speed of waves on strings.",
  },
  {
    key: "lens", title: "Ray diagrams for a convex lens", subject: "physics", chapter: "optics",
    intro: "Move an object along the axis of a convex lens and watch the image change size, position and nature.",
    steps: [
      { title: "Ray 1", body: "A ray parallel to the axis refracts through the far focus $F$." },
      { title: "Ray 2", body: "A ray through the optical centre passes undeviated." },
      { title: "Real image", body: "Object beyond $F$: image is real and inverted on the other side." },
      { title: "Virtual image", body: "Object inside $F$: rays diverge; the image is virtual, upright and magnified (magnifying glass)." },
    ],
    math: "$\\dfrac1v - \\dfrac1u = \\dfrac1f$ (Cartesian signs), magnification $m = v/u$.",
    realLife: "Cameras, the human eye, projectors and magnifying glasses.",
    jee: "Sign-convention traps, displacement method, lens combinations and minimum object–image distance $4f$.",
  },
  {
    key: "bohr", title: "Bohr energy levels and spectral series", subject: "chemistry", chapter: "atomic-structure", topic: "bohr-model-hydrogen-spectrum",
    intro: "Trigger electron transitions in hydrogen and see the photon wavelength and series they produce.",
    steps: [
      { title: "Energy levels", body: "Allowed energies $E_n = -13.6/n^2$ eV crowd together as $n$ grows." },
      { title: "Emission", body: "An electron dropping from $n_2$ to $n_1$ emits a photon of energy $E_{n_2} - E_{n_1}$." },
      { title: "Series", body: "Lyman ($n_1 = 1$, UV), Balmer ($n_1 = 2$, visible), Paschen ($n_1 = 3$, IR)." },
      { title: "Series limit", body: "As $n_2 \\to \\infty$ the lines converge to the series limit." },
    ],
    math: "$\\dfrac1\\lambda = R_H Z^2\\left(\\dfrac1{n_1^2} - \\dfrac1{n_2^2}\\right)$, $R_H = 1.097\\times10^7$ m⁻¹.",
    realLife: "Astronomers identify hydrogen in stars and nebulae from Balmer lines (the red H-α line at 656 nm).",
    jee: "Wavelength ratios, number of lines, He⁺/Li²⁺ scaling, series identification.",
  },
  {
    key: "kinetics", title: "Concentration–time curves for different orders", subject: "chemistry", chapter: "chemical-kinetics", topic: "rate-law-order",
    intro: "Compare how reactant concentration falls for zero-, first- and second-order reactions with the same starting concentration.",
    steps: [
      { title: "Zero order", body: "$[A] = [A]_0 - kt$: a straight line that reaches zero at $t = [A]_0/k$." },
      { title: "First order", body: "$[A] = [A]_0e^{-kt}$: equal fractions disappear in equal times — constant half-life." },
      { title: "Second order", body: "$1/[A] = 1/[A]_0 + kt$: a long tail; half-life grows as the reaction proceeds." },
      { title: "Half-life markers", body: "Watch the dashed lines: only the first-order half-lives are evenly spaced." },
    ],
    math: "$t_{1/2}$: zero order $[A]_0/2k$; first order $0.693/k$; second order $1/k[A]_0$.",
    realLife: "Drug elimination from the bloodstream (often first order) and radioactive dating.",
    jee: "Identify order from graphs or half-life behaviour; integrated-rate calculations.",
  },
  {
    key: "vsepr", title: "VSEPR molecular geometry", subject: "chemistry", chapter: "chemical-bonding",
    intro: "Rotate 3D models of molecules and see how bonding pairs and lone pairs set their shapes and bond angles.",
    steps: [
      { title: "Electron domains", body: "Count bonding pairs and lone pairs around the central atom." },
      { title: "Minimise repulsion", body: "Domains spread out as far as possible: linear, trigonal planar, tetrahedral, trigonal bipyramidal, octahedral." },
      { title: "Lone pairs compress angles", body: "Repulsion order: lone–lone > lone–bond > bond–bond. So CH₄ 109.5°, NH₃ ≈ 107°, H₂O ≈ 104.5°." },
      { title: "Shape vs geometry", body: "The shape names only atom positions: H₂O has tetrahedral electron geometry but a bent shape." },
    ],
    math: "Steric number $=$ bonding pairs $+$ lone pairs; it predicts hybridisation (2 → sp, 3 → sp², 4 → sp³, 5 → sp³d, 6 → sp³d²).",
    realLife: "Molecular shape determines polarity, boiling point and how drugs fit into enzymes.",
    jee: "Shapes of interhalogens and xenon fluorides, bond-angle comparisons, and polarity.",
  },
  {
    key: "orbitals", title: "Atomic orbitals", subject: "chemistry", chapter: "atomic-structure",
    intro: "Explore probability-density pictures of s, p and d orbitals, and locate their nodes.",
    steps: [
      { title: "s orbitals", body: "Spherical; the 2s and 3s orbitals have $n-1$ radial nodes." },
      { title: "p orbitals", body: "Dumbbell-shaped along an axis, with a nodal plane through the nucleus." },
      { title: "d orbitals", body: "Four-lobed (and the special $d_{z^2}$) with two angular nodes." },
      { title: "Counting nodes", body: "Total nodes $= n - 1$; angular nodes $= l$; radial nodes $= n - l - 1$." },
    ],
    math: "Probability density $\\propto |\\psi|^2$. For $n, l$: radial nodes $n - l - 1$, angular nodes $l$.",
    realLife: "Orbital shapes explain bonding geometry and the colours of transition-metal compounds.",
    jee: "Node counting, identifying orbitals from nodal planes, and quantum-number questions.",
  },
  {
    key: "galvanic", title: "Daniell cell", subject: "chemistry", chapter: "redox-electrochemistry",
    intro: "Watch electrons flow from zinc to copper through the wire while ions move through the salt bridge.",
    steps: [
      { title: "Anode (oxidation)", body: "$\\text{Zn} \\to \\text{Zn}^{2+} + 2e^-$ — the zinc electrode slowly dissolves." },
      { title: "External circuit", body: "Electrons travel through the wire from Zn (−) to Cu (+)." },
      { title: "Cathode (reduction)", body: "$\\text{Cu}^{2+} + 2e^- \\to \\text{Cu}$ — copper deposits on the cathode." },
      { title: "Salt bridge", body: "Anions drift toward the anode compartment and cations toward the cathode to keep both solutions neutral." },
    ],
    math: "$E^\\circ_{cell} = E^\\circ_{cathode} - E^\\circ_{anode} = 0.34 - (-0.76) = 1.10\\,\\text{V}$; Nernst: $E = E^\\circ - \\dfrac{0.0591}{n}\\log Q$ at 298 K.",
    realLife: "Batteries in phones and cars work on the same principle.",
    jee: "Nernst-equation calculations, $\\Delta G^\\circ = -nFE^\\circ$, and identifying anode/cathode.",
  },
  {
    key: "transform", title: "Function transformations", subject: "mathematics", chapter: "sets-relations-functions",
    intro: "Apply shifts, stretches and reflections to standard graphs and see how $y = a\\,f(b(x - h)) + k$ changes shape.",
    steps: [
      { title: "Vertical shift", body: "$f(x) + k$ moves the graph up by $k$." },
      { title: "Horizontal shift", body: "$f(x - h)$ moves the graph right by $h$ (note the minus sign)." },
      { title: "Stretches", body: "$a\\,f(x)$ stretches vertically; $f(bx)$ compresses horizontally by factor $b$." },
      { title: "Reflections", body: "$-f(x)$ reflects in the $x$-axis; $f(-x)$ reflects in the $y$-axis. This step applies both at once ($a = b = -1$), giving $-f(-x)$; set only one of them to $-1$ to see each reflection alone." },
    ],
    math: "$y = a\\,f(b(x-h)) + k$. For quadratics, the roots are where the transformed graph meets the $x$-axis.",
    realLife: "Signal processing and graphics use the same shifts and scalings.",
    jee: "Sketching transformed graphs quickly to count solutions of equations.",
  },
  {
    key: "derivative", title: "The derivative as a slope", subject: "mathematics", chapter: "limits-continuity-differentiability",
    intro: "Shrink a secant line into a tangent and watch the slope approach the derivative.",
    steps: [
      { title: "Secant", body: "Join $(x, f(x))$ and $(x + h, f(x + h))$. Its slope is $\\dfrac{f(x+h) - f(x)}{h}$." },
      { title: "Shrink h", body: "As $h \\to 0$, the secant rotates toward the tangent." },
      { title: "Tangent", body: "The limit of the secant slope is $f'(x)$." },
      { title: "Sign of f′", body: "Positive slope: increasing; zero: possible maximum or minimum; negative: decreasing." },
    ],
    math: "$f'(x) = \\displaystyle\\lim_{h\\to0}\\dfrac{f(x+h) - f(x)}{h}$.",
    realLife: "Velocity is the derivative of position; marginal cost is the derivative of cost.",
    jee: "Tangents and normals, monotonicity and extrema all rest on this geometric picture.",
  },
  {
    key: "riemann", title: "Integration as area (Riemann sums)", subject: "mathematics", chapter: "integral-calculus", topic: "definite-integrals",
    intro: "Approximate the area under a curve with rectangles and watch the sum converge to the definite integral.",
    steps: [
      { title: "Few rectangles", body: "With $n = 4$ strips the approximation is rough." },
      { title: "More strips", body: "Doubling $n$ halves the strip width and shrinks the error." },
      { title: "Left, right, midpoint", body: "Different sample points give different sums but the same limit." },
      { title: "The limit", body: "As $n \\to \\infty$ the sum equals $\\int_a^b f(x)\\,dx$." },
    ],
    math: "$\\displaystyle\\int_a^b f(x)\\,dx = \\lim_{n\\to\\infty}\\sum_{i=1}^n f(x_i)\\Delta x$, $\\Delta x = \\dfrac{b-a}{n}$.",
    realLife: "Distance from a speedometer record, work by a variable force, total rainfall from a rate graph.",
    jee: "Limits of sums converted to integrals; area between curves.",
  },
  {
    key: "conics", title: "Conic sections", subject: "mathematics", chapter: "coordinate-geometry",
    intro: "Change the eccentricity and watch a conic morph from ellipse to parabola to hyperbola, with its foci and directrix.",
    steps: [
      { title: "Focus–directrix definition", body: "A conic is the locus of points whose distance from a focus is $e$ times the distance from a directrix." },
      { title: "Ellipse (e < 1)", body: "$\\dfrac{x^2}{a^2} + \\dfrac{y^2}{b^2} = 1$, $b^2 = a^2(1 - e^2)$; sum of focal distances $= 2a$." },
      { title: "Parabola (e = 1)", body: "$y^2 = 4ax$; every point is equidistant from focus and directrix." },
      { title: "Hyperbola (e > 1)", body: "$\\dfrac{x^2}{a^2} - \\dfrac{y^2}{b^2} = 1$, $b^2 = a^2(e^2 - 1)$; difference of focal distances $= 2a$." },
    ],
    math: "$SP = e\\cdot PM$. Foci at $(\\pm ae, 0)$; directrices $x = \\pm a/e$ (ellipse and hyperbola).",
    realLife: "Planetary orbits (ellipses), satellite dishes and headlights (parabolas), and navigation systems (hyperbolas).",
    jee: "Eccentricity, focal-distance properties, tangents and latus rectum.",
  },
];

export const ANIMATIONS: AnimationSeed[] = [...FIRST, ...MORE_ANIMATIONS].map((a) => (EXAMPLES[a.key] ? { ...a, jee: `${a.jee}\n\n**Example.** ${EXAMPLES[a.key]}` } : a));
