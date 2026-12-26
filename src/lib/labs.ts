/** Which simulations each lab shows, grouped by area. Anything new an admin adds appears under "More". */
export const LABS: Record<string, { title: string; about: string; areas: { name: string; keys: string[] }[] }> = {
  physics: { title: "Physics Lab", about: "Pick an experiment, change the values and see what happens.", areas: [
    { name: "Mechanics", keys: ["projectile", "incline", "circular", "collision", "rolling", "orbit"] },
    { name: "Waves and light", keys: ["shm", "wave", "lens", "slits"] },
    { name: "Electricity and magnetism", keys: ["efield", "circuit", "magnetic"] },
  ] },
  chemistry: { title: "Chemistry Lab", about: "Pick an experiment, change the values and see what happens.", areas: [
    { name: "Physical chemistry", keys: ["equilibrium", "gibbs", "kinetics", "galvanic"] },
    { name: "Atoms and bonding", keys: ["bohr", "orbitals", "bonding", "vsepr"] },
    { name: "Organic mechanisms", keys: ["mechanism"] },
  ] },
  mathematics: { title: "Mathematics Lab", about: "Draw any function, or pick an experiment and change the values.", areas: [
    { name: "Functions and calculus", keys: ["transform", "limits", "derivative", "riemann"] },
    { name: "Geometry and vectors", keys: ["circleline", "conics", "vectors", "surface"] },
    { name: "Probability", keys: ["probability"] },
  ] },
};
