import type { SimDef } from "./types";
import { projectile, shm, efield, wave, lens } from "./sims-physics";
import { bohr, kinetics, vsepr, orbitals, galvanic } from "./sims-chemistry";
import { transform, derivative, riemann, conics } from "./sims-math";
import { incline, circular, rolling, collision, orbit, circuit, magnetic, slits } from "./sims-physics-2";
import { limits, mechanism, probability } from "./sims-concepts";
import { equilibrium, gibbs, bonding, vectors, surface, circleline } from "./sims-more";

/** Interactive simulations, keyed by the Animation.key stored in the database. */
export const SIMS: Record<string, SimDef> = Object.fromEntries(
  [projectile, shm, efield, wave, lens, bohr, kinetics, vsepr, orbitals, galvanic, transform, derivative, riemann, conics,
    incline, circular, rolling, collision, orbit, circuit, magnetic, slits, equilibrium, gibbs, bonding, vectors, surface, circleline, limits, probability, mechanism].map((s) => [s.key, s]),
);

export const SIM_KEYS = Object.keys(SIMS);
