export type IdCardData = { name: string; rollNo: string; className: string; college: string };
export const CONTACT_EMAIL = "jee.edge100@gmail.com";
export const FOUNDER = "Ruchira Chowdary";
/** 27JE001 belongs to the 2027 batch. */
export const batchYear = (rollNo: string) => `20${rollNo.slice(0, 2)}`;
/** millimetres, the size of a bank card */
export const CARD = { w: 85.6, h: 54 };
