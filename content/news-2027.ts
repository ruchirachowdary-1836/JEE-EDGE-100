/**
 * JEE 2027 news board. Newest first. Add an item at the top and update NEWS_CHECKED.
 * source "official" = read on the NTA / IIT site itself. "reported" = news sites only; say so and link to where the student can confirm it.
 */
export type NewsItem = { date: string; exam: "JEE Main" | "JEE Advanced" | "Boards"; tag: string; title: string; points: string[]; source: "official" | "reported"; links: { label: string; url: string }[]; opens?: string; closes?: string };
export type KeyDate = { exam: "JEE Main Session 1" | "JEE Main Session 2" | "JEE Advanced" | "CBSE Class 12"; what: string; when: string; from: string; to: string; reported?: boolean };

export const NEWS_CHECKED = "2026-12-25";
const PDF = "https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads";
export const LINKS = {
  main: "https://jeemain.nta.nic.in/", notices: "https://jeemain.nta.nic.in/public-notices/", bulletin: `${PDF}/2026/10/202610241890224107.pdf`, syllabus: `${PDF}/2026/10/20261024683680768.pdf`, faq: `${PDF}/2026/11/202611201718701424.pdf`,
  adv: "https://jeeadv.ac.in/", advElig: "https://jeeadv.ac.in/eligibility.html",
};

export const NEWS: NewsItem[] = [
  {
    date: "2026-12-24", exam: "JEE Main", tag: "Action needed", source: "official", opens: "2026-12-24", closes: "2026-12-28",
    title: "Session 1: withdraw your application and get 80% of the fee back",
    points: ["For candidates who have registered but do not want to sit Session 1. The window is 24 to 28 December 2026, up to 11:50 PM.", "80% of the application fee is refunded to the account it was paid from. Correction fee and late fee are not refunded.", "Withdrawal is final: no Session 1 admit card will be issued. Requests by email or post are not accepted.", "NTA says 14,20,542 candidates registered for Session 1."],
    links: [{ label: "NTA notice (PDF)", url: `${PDF}/2026/12/20261224838335182.pdf` }, { label: "Log in on the NTA site", url: LINKS.main }],
  },
  {
    date: "2026-12-22", exam: "JEE Main", tag: "Correction", source: "official", opens: "2026-12-22", closes: "2026-12-25",
    title: "Category correction reopened for eligible Himachal Pradesh candidates",
    points: ["Only for the Hatti community of the Trans-Giri region of Sirmaur district, to change category from General to ST.", "Open 22 to 25 December 2026, up to 11:50 PM. No request is accepted after that.", "A false claim can lead to cancellation and debarment."],
    links: [{ label: "NTA notice (PDF)", url: `${PDF}/2026/12/202612221466224312.pdf` }],
  },
  {
    date: "2026-11-27", exam: "JEE Main", tag: "Correction", source: "official", opens: "2026-11-27", closes: "2026-11-29",
    title: "Session 1 application correction window",
    points: ["Particulars could be corrected from 27 to 29 November 2026, up to 11:50 PM."],
    links: [{ label: "NTA notice (PDF)", url: `${PDF}/2026/11/20261127653356155.pdf` }],
  },
  {
    date: "2026-11-13", exam: "JEE Advanced", tag: "Exam date", source: "official",
    title: "JEE Advanced 2027 is on Sunday, 23 May 2027",
    points: ["Announced on 13 November 2026 by IIT Delhi, the organising institute.", "The syllabus, brochure and registration dates were not on the site when this page was checked."],
    links: [{ label: "jeeadv.ac.in", url: LINKS.adv }],
  },
  {
    date: "2026-11-13", exam: "JEE Advanced", tag: "Eligibility", source: "official",
    title: "JEE Advanced 2027 eligibility: the five conditions",
    points: ["Be among the top 2,50,000 candidates (all categories) in the B.E./B.Tech paper of JEE Main 2027.", "Born on or after 1 October 2002. SC, ST and PwD candidates: on or after 1 October 1997.", "At most two attempts, in two consecutive years.", "First appeared for Class 12 in 2026 or 2027 with Physics, Chemistry and Mathematics. There is a narrow exception for boards that declared 2024-25 results on or after 12 June 2025.", "Not admitted earlier to an IIT under the conditions on the page. Read them if you took part in JoSAA 2026."],
    links: [{ label: "Full eligibility page", url: LINKS.advElig }],
  },
  {
    date: "2026-11-13", exam: "JEE Advanced", tag: "Calculator", source: "reported",
    title: "On-screen basic calculator reported for JEE Advanced 2027",
    points: ["Aakash reports that a basic, non-scientific on-screen calculator will be available. How it can be used is not yet explained.", "This does not apply to JEE Main: the NTA bulletin lists calculators among barred items. Keep practising without one."],
    links: [{ label: "Aakash report", url: "https://news.aakash.ac.in/entrance-exams/jee-advanced-2027-exam-date" }, { label: "Confirm on jeeadv.ac.in", url: LINKS.adv }],
  },
  {
    date: "2026-11-06", exam: "Boards", tag: "Date sheet", source: "reported",
    title: "CBSE Class 12: Physics 16 Feb, Chemistry 27 Feb, Mathematics 9 March 2027",
    points: ["Education sites that carry the CBSE date sheet list these dates, with theory exams from 16 February to 9 April 2027.", "All three papers fall between JEE Main Session 1 and Session 2. State board students should check their own board."],
    links: [{ label: "Confirm on cbse.gov.in", url: "https://www.cbse.gov.in/" }, { label: "Shiksha report", url: "https://www.shiksha.com/boards/articles/cbse-date-sheet-2027-class-12-10-pdf-download-blogId-241241" }],
  },
  {
    date: "2026-10-30", exam: "JEE Main", tag: "Rule", source: "official",
    title: "Filled more than one form? Only the last paid one counts",
    points: ["The last form with the fee paid and confirmation page generated is the valid one.", "Holding two application numbers is not treated as unfair means. Appearing twice in the same session is.", "NTA help desk: 011-40759000, 011-69227700, jeemain@nta.ac.in."],
    links: [{ label: "NTA notice (PDF)", url: `${PDF}/2026/10/202610302102025182.pdf` }],
  },
  {
    date: "2026-10-28", exam: "JEE Main", tag: "Registration", source: "official",
    title: "Use your own DigiLocker login and match your Class 10 certificate",
    points: ["Useful for Session 2 forms too: log in with your own DigiLocker, JanParichay or e-Pramaan account and do Re-KYC first.", "Name and date of birth must be the same as on the Class 10 certificate."],
    links: [{ label: "NTA advisory (PDF)", url: `${PDF}/2026/10/202610281658843201.pdf` }],
  },
  {
    date: "2026-10-24", exam: "JEE Main", tag: "Pattern", source: "official",
    title: "JEE Main 2027 bulletin: 75 questions, all compulsory, better of two scores",
    points: ["Physics, Chemistry and Mathematics: 20 MCQs and 5 numerical questions each. 300 marks, 3 hours, 13 languages.", "Negative marking of 1 in both sections. Numerical answers are rounded to the nearest integer.", "If you sit both sessions, the better total NTA score is used.", "Ties are broken by NTA score in Mathematics, then Physics, then Chemistry, then by the lower ratio of wrong to right answers.", "Eligible: Class 12 passed in 2025 or 2026, or appearing in 2027. There is no age limit for JEE Main."],
    links: [{ label: "Information Bulletin (PDF)", url: LINKS.bulletin }, { label: "Syllabus 2027 (PDF)", url: LINKS.syllabus }, { label: "FAQ (PDF)", url: LINKS.faq }],
  },
  {
    date: "2026-04-20", exam: "JEE Main", tag: "Cut-off", source: "reported",
    title: "Last year's mark to beat: 93.41 percentile (General) for JEE Advanced 2026",
    points: ["Careers360 reports that 2,50,182 candidates qualified in 2026, and the General cut-off rose to 93.4123549 percentile.", "The 2027 cut-off will depend on this year's candidates. Use this figure as a floor to clear, not a target."],
    links: [{ label: "Careers360 report", url: "https://news.careers360.com/jee-main-2026-cut-offs-for-all-categories-qualify-for-jee-advanced-year" }, { label: "NTA site", url: LINKS.main }],
  },
];

export const KEY_DATES: KeyDate[] = [
  { exam: "JEE Main Session 1", what: "Withdrawal with 80% refund", when: "24-28 Dec 2026", from: "2026-12-24", to: "2026-12-28" },
  { exam: "JEE Main Session 1", what: "City intimation slip", when: "30 Dec 2026", from: "2026-12-30", to: "2026-12-30" },
  { exam: "JEE Main Session 2", what: "Application form", when: "5 Jan - 3 Feb 2027", from: "2027-01-05", to: "2027-02-03" },
  { exam: "JEE Main Session 1", what: "Admit card", when: "13 Jan 2027", from: "2027-01-13", to: "2027-01-13" },
  { exam: "JEE Main Session 1", what: "Exam", when: "20, 21, 22, 23, 24 and 28 Jan 2027", from: "2027-01-20", to: "2027-01-28" },
  { exam: "JEE Main Session 2", what: "Application with ₹500 late fee", when: "4-7 Feb 2027", from: "2027-02-04", to: "2027-02-07" },
  { exam: "JEE Main Session 2", what: "Form correction", when: "8-10 Feb 2027", from: "2027-02-08", to: "2027-02-10" },
  { exam: "CBSE Class 12", what: "Physics / Chemistry / Mathematics", when: "16 Feb / 27 Feb / 9 Mar 2027", from: "2027-02-16", to: "2027-03-09", reported: true },
  { exam: "JEE Main Session 2", what: "City intimation slip", when: "12 Mar 2027", from: "2027-03-12", to: "2027-03-12" },
  { exam: "JEE Main Session 2", what: "Admit card", when: "25 Mar 2027", from: "2027-03-25", to: "2027-03-25" },
  { exam: "JEE Main Session 2", what: "Exam", when: "2-7 Apr 2027", from: "2027-04-02", to: "2027-04-07" },
  { exam: "JEE Advanced", what: "Exam (Paper 1 and Paper 2)", when: "23 May 2027", from: "2027-05-23", to: "2027-05-23" },
];

export const OFFICIAL_LINKS = [
  { group: "JEE Main 2027", links: [["Official website", LINKS.main], ["Public notices", LINKS.notices], ["Information Bulletin (PDF)", LINKS.bulletin], ["Syllabus (PDF)", LINKS.syllabus], ["FAQ (PDF)", LINKS.faq], ["Contact NTA", "https://jeemain.nta.nic.in/contact-us/"]] },
  { group: "Past papers and practice", links: [["2026 archive", "https://jeemain.nta.nic.in/2026-archive/"], ["Question papers page", "https://jeemain.nta.nic.in/question-papers-2025/"], ["2 Apr 2026, Shift 1 (PDF)", `${PDF}/2026/04/202604092096865379.pdf`], ["4 Apr 2026, Shift 1 (PDF)", `${PDF}/2026/04/202604091916616339.pdf`], ["5 Apr 2026, Shift 1 (PDF)", `${PDF}/2026/04/20260409828731207.pdf`], ["National Test Abhyas", "https://www.nta.ac.in/abhyas"]] },
  { group: "JEE Advanced and admissions", links: [["JEE Advanced 2027", LINKS.adv], ["Eligibility", LINKS.advElig], ["JoSAA counselling", "https://josaa.nic.in/"], ["CSAB", "https://csab.nic.in/"]] },
] as { group: string; links: [string, string][] }[];
