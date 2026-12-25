/**
 * Which chapters a chapter builds on, most important first. Written by hand from what each chapter's notes use.
 * It drives "learn this first" advice in the learning path and in Question DNA.
 */
export const PREREQUISITES: Record<string, string[]> = {
  // Physics
  "units-and-measurements": [], kinematics: ["vector-algebra", "limits-continuity-differentiability"], "laws-of-motion": ["kinematics"], "work-energy-power": ["laws-of-motion"],
  "rotational-motion": ["laws-of-motion", "work-energy-power"], gravitation: ["laws-of-motion", "work-energy-power"], "properties-of-solids-and-liquids": ["laws-of-motion"], thermodynamics: ["properties-of-solids-and-liquids"],
  "kinetic-theory-of-gases": ["thermodynamics"], "oscillations-and-waves": ["work-energy-power", "trigonometry"], electrostatics: ["work-energy-power", "vector-algebra"], "current-electricity": ["electrostatics"],
  "magnetic-effects-and-magnetism": ["current-electricity", "vector-algebra"], "emi-and-ac": ["magnetic-effects-and-magnetism", "current-electricity"], "electromagnetic-waves": ["emi-and-ac"], optics: ["oscillations-and-waves"],
  "dual-nature": ["work-energy-power"], "atoms-and-nuclei": ["dual-nature", "electrostatics"], "electronic-devices": ["current-electricity"], "experimental-skills": ["units-and-measurements"],
  // Chemistry
  "basic-concepts": [], "atomic-structure": ["basic-concepts"], "chemical-bonding": ["atomic-structure", "periodicity"], "chemical-thermodynamics": ["basic-concepts"], solutions: ["basic-concepts"],
  equilibrium: ["basic-concepts", "chemical-thermodynamics"], "redox-electrochemistry": ["equilibrium", "chemical-thermodynamics"], "chemical-kinetics": ["basic-concepts"], periodicity: ["atomic-structure"],
  "p-block": ["periodicity", "chemical-bonding"], "d-f-block": ["periodicity"], "coordination-compounds": ["d-f-block", "chemical-bonding"], "purification-characterisation": ["basic-concepts"],
  "basic-principles-organic": ["chemical-bonding"], hydrocarbons: ["basic-principles-organic"], "haloalkanes-haloarenes": ["hydrocarbons"], "oxygen-compounds": ["haloalkanes-haloarenes"], "nitrogen-compounds": ["oxygen-compounds"],
  biomolecules: ["oxygen-compounds", "nitrogen-compounds"], "practical-chemistry": ["equilibrium"],
  // Mathematics
  "sets-relations-functions": [], "complex-quadratic": ["trigonometry"], "matrices-determinants": [], "permutations-combinations": [], "binomial-theorem": ["permutations-combinations"], "sequences-series": [],
  "limits-continuity-differentiability": ["sets-relations-functions", "trigonometry"], "integral-calculus": ["limits-continuity-differentiability"], "differential-equations": ["integral-calculus"], "coordinate-geometry": ["complex-quadratic"],
  "three-d-geometry": ["vector-algebra"], "vector-algebra": ["trigonometry"], "statistics-probability": ["permutations-combinations"], trigonometry: [],
};
