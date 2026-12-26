import { db } from "./db";
import { DEFAULT_SRS_RULES } from "./srs";
import type { QType, TypeMarks } from "./scoring";

export type ExamPattern = {
  name: string;
  durationMin: number;
  sections: { subject: string; mcq: number; numerical: number }[];
  marks: { correct: number; incorrectMcq: number; incorrectNumerical: number; unattempted: number };
  source: string;
};

export type GymRules = {
  /** minimum accuracy (0-100) on a level before the next level unlocks */
  minAccuracy: number;
  /** fraction (0-100) of the level's questions that must be attempted */
  minCompletion: number;
};

export type SrsRules = {
  /** interval multipliers and caps for the SM-2 style scheduler */
  firstIntervalDays: number;
  secondIntervalDays: number;
  maxIntervalDays: number;
  mistakeReviewDays: number[];
};

export type MasteryRules = { minAttempts: number; minAccuracy: number; minLevelCleared: number; minRevisions: number };

/** One JEE Advanced paper: how many questions of each type per subject, and the marks for each type. */
export type AdvancedPattern = { name: string; durationMin: number; perSubject: Record<QType, number>; types: TypeMarks; source: string };

export type ProctorRules = {
  /** warnings after which the attempt is flagged for an admin to look at */
  warnLimit: number;
  /** FLAG: mark for review. RECORD: only keep the log. Nothing here ever disqualifies a student. */
  onLimit: "FLAG" | "RECORD";
  /** look for a face in the camera picture, on the student's own device */
  faceCheck: boolean;
  /** seconds between saved pictures; 0 saves none */
  snapshotSec: number;
  /** saved pictures are deleted after this many days */
  snapshotDays: number;
};

export type AiRules = { enabled: boolean; dailyLimit: number };

export type ReadinessWeights = Record<"syllabus" | "mocks" | "accuracy" | "consistency" | "revision" | "speed", number>;
/** How much each part counts toward the readiness score, in percent. Each exam's parts add up to 100. */
export type ReadinessRules = { main: ReadinessWeights; advanced: ReadinessWeights };

/** Free and premium access. While `enabled` is false every student has everything. */
export type PlanRules = { enabled: boolean; premiumAiLimit: number; premiumFeatures: string[] };

export type AppSettings = {
  examPattern: ExamPattern;
  advancedPattern: AdvancedPattern;
  /** the second JEE Advanced paper of the day */
  advancedPattern2: AdvancedPattern;
  proctor: ProctorRules;
  ai: AiRules;
  readiness: ReadinessRules;
  plans: PlanRules;
  examDates: { label: string; date: string }[];
  syllabus: { version: string; note: string };
  gym: GymRules;
  srs: SrsRules;
  mastery: MasteryRules;
};

export const DEFAULT_SETTINGS: AppSettings = {
  examPattern: {
    name: "JEE Main Paper 1 (B.E./B.Tech.)",
    durationMin: 180,
    sections: [
      { subject: "physics", mcq: 20, numerical: 5 },
      { subject: "chemistry", mcq: 20, numerical: 5 },
      { subject: "mathematics", mcq: 20, numerical: 5 },
    ],
    marks: { correct: 4, incorrectMcq: -1, incorrectNumerical: -1, unattempted: 0 },
    source:
      "Confirmed in the official JEE Main 2027 Information Bulletin (NTA, uploaded 24 Oct 2026; checked 19 Nov 2026): 75 compulsory questions, 20 MCQ + 5 numerical per subject, 300 marks, 3 hours (4 hours for PwD/PwBD candidates eligible for a scribe), +4/−1/0 in both sections. Section B answers are entered as integers, rounded off to the nearest integer.",
  },
  advancedPattern: {
    name: "JEE Advanced (one paper)",
    durationMin: 180,
    perSubject: { MCQ: 4, MULTIPLE: 4, NUMERICAL: 4, MATCH: 4 },
    types: {
      MCQ: { correct: 3, wrong: -1 },
      MULTIPLE: { correct: 4, wrong: -1, partial: true },
      NUMERICAL: { correct: 4, wrong: 0 },
      MATCH: { correct: 4, wrong: -1 },
    },
    source: "Read from the official JEE (Advanced) 2026 Paper 1 (jeeadv.ac.in, checked 25 Dec 2026). The pattern changes from year to year; update this when the new paper or instructions are published.",
  },
  advancedPattern2: {
    name: "JEE Advanced Paper 2",
    durationMin: 180,
    perSubject: { MCQ: 4, MULTIPLE: 4, NUMERICAL: 4, MATCH: 4 },
    types: {
      MCQ: { correct: 3, wrong: -1 },
      MULTIPLE: { correct: 4, wrong: -1, partial: true },
      NUMERICAL: { correct: 4, wrong: 0 },
      MATCH: { correct: 4, wrong: -1 },
    },
    source: "Starting values copied from Paper 1. They have not been checked against an official Paper 2, so compare them with jeeadv.ac.in before you build a paper from them.",
  },
  proctor: { warnLimit: 3, onLimit: "FLAG", faceCheck: true, snapshotSec: 0, snapshotDays: 7 },
  ai: { enabled: true, dailyLimit: 20 },
  readiness: {
    main: { syllabus: 30, mocks: 25, accuracy: 15, consistency: 10, revision: 10, speed: 10 },
    advanced: { syllabus: 35, mocks: 30, accuracy: 15, consistency: 5, revision: 10, speed: 5 },
  },
  plans: { enabled: false, premiumAiLimit: 60, premiumFeatures: [] },
  examDates: [
    { label: "JEE Main 2027 — Session 1 (20–24 and 28 Jan 2027, official)", date: "2027-01-20" },
    { label: "JEE Main 2027 — Session 2 (2–7 Apr 2027, official)", date: "2027-04-02" },
    { label: "JEE Advanced 2027 (Sunday 23 May 2027, official — jeeadv.ac.in)", date: "2027-05-23" },
  ],
  syllabus: {
    version: "official NTA JEE Main 2027 syllabus (PDF uploaded 24 Oct 2026, verified 18 Nov 2026)",
    note: "Each topic lists what the 2027 syllabus covers; material taught here beyond it is labelled “Beyond JEE Main 2027”. The JEE Advanced 2027 syllabus has not been published yet.",
  },
  gym: { minAccuracy: 70, minCompletion: 100 },
  srs: DEFAULT_SRS_RULES,
  mastery: { minAttempts: 8, minAccuracy: 80, minLevelCleared: 4, minRevisions: 1 },
};

export async function getSettings(): Promise<AppSettings> {
  const rows = await db.appConfig.findMany();
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (r.key in out) out[r.key] = r.value;
  return out as AppSettings;
}

export async function saveSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
  await db.appConfig.upsert({
    where: { key },
    create: { key, value: value as object },
    update: { value: value as object },
  });
}
