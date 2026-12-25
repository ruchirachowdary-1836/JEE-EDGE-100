// Five full-length JEE Main 2027 practice papers: 20 MCQ + 5 integer-type per subject, medium-to-hard.
// Original questions written to the published 2027 syllabus and pattern. They are not leaked, recalled or official NTA questions.
import type { Mock2027 } from "./format";
import { P1 } from "./mock-1-physics";
import { C1 } from "./mock-1-chemistry";
import { M1 } from "./mock-1-mathematics";
import { P2 } from "./mock-2-physics";
import { C2 } from "./mock-2-chemistry";
import { M2 } from "./mock-2-mathematics";
import { P3 } from "./mock-3-physics";
import { C3 } from "./mock-3-chemistry";
import { M3 } from "./mock-3-mathematics";
import { P4 } from "./mock-4-physics";
import { C4 } from "./mock-4-chemistry";
import { M4 } from "./mock-4-mathematics";
import { P5 } from "./mock-5-physics";
import { C5 } from "./mock-5-chemistry";
import { M5 } from "./mock-5-mathematics";

export const MOCKS_2027: Mock2027[] = [
  { slug: "2027-1", name: "Mock 1", physics: P1, chemistry: C1, mathematics: M1 },
  { slug: "2027-2", name: "Mock 2", physics: P2, chemistry: C2, mathematics: M2 },
  { slug: "2027-3", name: "Mock 3", physics: P3, chemistry: C3, mathematics: M3 },
  { slug: "2027-4", name: "Mock 4", physics: P4, chemistry: C4, mathematics: M4 },
  { slug: "2027-5", name: "Mock 5", physics: P5, chemistry: C5, mathematics: M5 },
];
