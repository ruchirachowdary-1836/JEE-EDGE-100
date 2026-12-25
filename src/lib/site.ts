import { headers } from "next/headers";

/** The site's public address: SITE_URL, or the one Render sets by itself. Empty when neither is known. */
export const SITE_URL = (process.env.SITE_URL?.trim() || process.env.RENDER_EXTERNAL_URL?.trim() || "").replace(/\/+$/, "");

export const SITE_ABOUT = "JEE EDGE 100 is a free website for students in India preparing for JEE Main and JEE Advanced 2027. It has notes for every topic of the JEE Main 2027 syllabus, original practice questions with solutions, mock tests, flashcards, simulations and a study planner.";

/** Pages anyone can open without an account. */
export const PUBLIC_PAGES = [
  { path: "/", name: "Home", about: "What JEE EDGE 100 offers and how it works" },
  { path: "/register", name: "Create account", about: "Free student account" },
  { path: "/login", name: "Student sign-in", about: "For students who already have an account" },
  { path: "/contact", name: "Contact", about: "Send the team a message" },
  { path: "/privacy", name: "Privacy Policy", about: "What is stored and who can see it" },
  { path: "/terms", name: "Terms and Conditions", about: "Rules for using the site" },
];

/** For files read by search engines, which need full addresses even when SITE_URL is not set. */
export const siteBase = () => SITE_URL || `https://${headers().get("x-forwarded-host") ?? headers().get("host")}`;
