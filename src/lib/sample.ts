/** Ids of invented records made by src/lib/sample-data.ts start with this. They are named "Sample Student 01" and so on, and their marksheets say "Sample data". */
export const SAMPLE_PREFIX = "sample-";
export const isSample = (id: string) => id.startsWith(SAMPLE_PREFIX);
export const SAMPLE_NOTE = "Sample data: invented student and marks, for demonstration only";
