import type { MistakeCategory } from "@prisma/client";
import { diagnose } from "./diagnose";

/**
 * The first guess at why an answer went wrong, kept until the student changes it. A question they have solved before and
 * now miss without rushing counts as a slip; everything else follows the diagnosis.
 */
export function autoCategory(x: Parameters<typeof diagnose>[0] & { solvedBefore: boolean }): MistakeCategory {
  const first = diagnose(x)[0].category;
  return x.solvedBefore && first !== "GUESSING" && first !== "TIME_MANAGEMENT" ? "SILLY" : first;
}
