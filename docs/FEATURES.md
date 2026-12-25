# Feature checklist

What is built, where it is, and how it was tested. "Suites" are `test:unit`, `test:e2e`, `test:platform` and `test:crawl`. "Browser" means it was used by hand in Chrome.

| Area | What works | Tested by |
|---|---|---|
| **Learn** | Master Notes, Concept Studio, Formula Lab, Physics, Chemistry and Mathematics Labs (28 simulations and a function plotter), study materials | Suites, browser |
| **Learning Path** | Lesson, practice that gets harder or easier with your answers, a check, then the next topic. Six mastery levels worked out from answers only | Suites |
| **Question Gym, Search, Quiz Generator** | 634 questions in five levels; filters; a quiz from the chapters you choose | Suites |
| **PYQ Library** | 34 papers as PDFs. Chapter trends appear only for tagged past questions an admin imports | Suites |
| **Exam Simulator** | JEE Main and JEE Advanced patterns set separately; server clock; answers saved as you go, offline too; restore after a reload; one submission only; automatic closing at time | Suites, browser |
| **Camera-checked mode** | Consent, camera test, full screen, face count on the student's own device, event log, warnings, admin review. Never ends a test or changes marks | Suites, browser with a simulated camera |
| **Rankings** | First attempts among students here. Not an All India Rank or an NTA percentile | Suites |
| **Rank Analytics** | Marks lost, speed, accuracy, weak chapters and habits, from saved answers | Suites |
| **Improve** | Mistake Notebook with error types, Revision Centre, Flashcards, Smart Notes | Suites |
| **Doubt Solver, step-by-step help** | Without an AI key: finds notes and similar questions, and shows checked solutions one step at a time. With a key: written answers and photo questions | Suites **without a key only** |
| **Focus** | Study Planner, Focus Room, Formula Arena, weekly challenges. Points come from right answers, not screen time | Suites |
| **Community** | Boards, study groups by code, reports, moderation. Contact details are refused. Closed during a test | Suites |
| **Offline Study** | Save chapters, study with no internet, answers sent once when back online | Suites, browser with the network off |
| **Admin** | Students, marks, exam sessions, moderation, announcements, platform use, activity log, review queue, question import (Excel, CSV, JSON), versions, quality checks | Suites |
| **Phones, tablets, computers** | Student and admin pages at 375, 768 and 1280 px; student pages in light and dark | Browser |

## Not included, and why

| Item | Reason |
|---|---|
| Locking the computer | A website cannot do it. For a supervised room, use Safe Exam Browser or a kiosk account on managed machines |
| Official rank or percentile | Only NTA and the IITs can give one |
| Answer keys for the past papers | The supplied PDFs have none |
| Automatic emails | There is no mail service. Password resets go through an admin |
| Large Formula Arena | It draws on the 15 fully explained Formula Lab entries, so rounds repeat. More entries can be added in Admin, Formulas |
