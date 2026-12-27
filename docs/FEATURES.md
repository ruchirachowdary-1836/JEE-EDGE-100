# Feature checklist

What is built, where it is, and how it was tested. "Suites" are `test:unit`, `test:e2e`, `test:platform`, `test:features` and `test:crawl`. "Browser" means it was used by hand in Chrome.

| Area | What works | Tested by |
|---|---|---|
| **Learn** | Master Notes, Concept Studio, Formula Lab, Physics, Chemistry and Mathematics Labs (31 simulations and a function plotter), study materials | Suites, browser |
| **Learning Path** | Lesson, practice that gets harder or easier with your answers, a check, then the next topic. Six mastery levels worked out from answers only | Suites |
| **Adaptive Practice** | Sets that follow topic scores, five difficulty bands, six question types, timed or not, saved | `test:features`, browser |
| **Daily action plan** | Tasks built from due work, ticked from saved answers, movable by up to 14 days | `test:features`, `test:unit` |
| **Readiness** | Separate Main and Advanced scores out of 100 with each part and weight shown. A study measure, not a rank | `test:unit` |
| **Advanced Arena** | Several-correct, matching, paragraph, whole-number and decimal questions with part marks | `test:features`, browser |
| **Formula recall** | Four-choice recall; New, Learning, Known, Mastered | `test:features` |
| **Reports and notifications** | Students report a question; an admin closes it; the student is told | `test:features` |
| **Free and premium** | Off by default: everyone has everything. No payment is taken | `test:features` |
| **Question Gym, Search, Quiz Generator** | 634 questions in five levels; filters; a quiz from the chapters you choose | Suites |
| **PYQ Library** | 52 papers as PDFs and as tests, one test for each shift, with analysis and marksheet | `test:pyq`, browser |
| **Exam Simulator** | JEE Main and JEE Advanced patterns set separately; server clock; answers saved as you go, offline too; restore after a reload; one submission only; automatic closing at time | Suites, browser |
| **Camera check** | Compulsory in every test: consent, camera test, full screen where the device has it, face count on the student's own device, event log, warnings, admin review. The questions are covered while the camera is off. Never ends a test or changes marks | Suites, browser with a simulated camera |
| **Percentile and rank card** | Estimate for full 300-mark papers on the 2026 scale, with the shift range, NTA's 2026 cutoffs and next targets. On the result page and in the marksheet. Always labelled as an estimate | `test:unit`, browser |
| **Practice after a test** | A test with a closing time is taken once while open and opens again 24 hours after it closes, outside the ranking | `test:unit`, `test:platform` |
| **Rankings** | First attempts among students here. Not an All India Rank or an NTA percentile | Suites |
| **Rank Analytics** | Marks lost, speed, accuracy, weak chapters and habits, from saved answers | Suites |
| **Improve** | Mistake Notebook with error types, Revision Centre, Flashcards, Smart Notes | Suites |
| **Doubt Solver, step-by-step help** | Without an AI key: finds notes and similar questions, and shows checked solutions one step at a time. With a key: written answers at Main or Advanced level, photo questions, and a warning when the AI is unsure | Suites, with a stand-in for the AI |
| **Focus** | Study Planner, Focus Room, Formula Arena, weekly challenges. Points come from right answers, not screen time | Suites |
| **Community** | Boards, study groups by code, reports, moderation. Contact details are refused. Closed during a test | Suites |
| **Offline Study** | Save chapters, study with no internet, answers sent once when back online | Suites, browser with the network off |
| **Admin** | Students, marks, exam sessions, moderation, announcements, platform use, activity log, review queue, question import (Excel, CSV, JSON), versions, quality checks | Suites |
| **Phones, tablets, computers** | Student and admin pages at 375, 768 and 1280 px; student pages in light and dark | Browser |

## Not included, and why

| Item | Reason |
|---|---|
| Locking the computer | A website cannot do it. For a supervised room, use Safe Exam Browser or a kiosk account on managed machines |
| Payments | Plans can be given by an admin, but nothing is sold |
| Testimonials | There are no real ones yet |
| Official rank or percentile | Only NTA and the IITs can give one. The percentile and rank card is an estimate |
| Answer keys for the past papers | The supplied PDFs have none |
| Automatic emails | There is no mail service. Password resets go through an admin |
| Large Formula Arena | It draws on the 15 fully explained Formula Lab entries, so rounds repeat. More entries can be added in Admin, Formulas |
