/** Ids of invented records made by scripts/sample-data.ts start with this. Anything built from them says "Sample data". */
export const SAMPLE_PREFIX = "sample-";
export const isSample = (id: string) => id.startsWith(SAMPLE_PREFIX);
export const SAMPLE_NOTE = "Sample data: invented students and marks, for demonstration only";
