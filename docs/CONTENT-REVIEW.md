# How the content was checked

Every seeded item (1,407 in all) shows **Checked**. This page says what that means and what it does not.

**It means:** the item was read through with AI help, and everything a script can test was tested. **It does not mean** a subject teacher has signed it off. Nobody has yet. If a teacher reviews the library, that is a further step, and a worthwhile one.

| Content | What was done |
|---|---|
| 114 notes, syllabus, formulas, comparisons, lessons, cards, reactions, exceptions | Read in full. Errors found were corrected (list below) |
| 634 practice questions | One correct key, a reason for every option, valid maths, no duplicates. All 273 numerical answers recomputed by a separate method: no mismatches |
| 375 mock questions | 305 answers recomputed from the text students see. The other 70 are conceptual and were read one by one |
| Formula coverage | 184 of 184 standard JEE formulas found in the notes |
| Periodic table | 118 elements checked for consistency |

Corrected while reading: carbocation order, carbonyl reactivity, anomers, XeF₂, Bohr energies, static friction, contact force between two blocks, a magnet falling through a ring, fringe width, and isomerism of tetrahedral complexes.

## Labels

- **Checked**: done as above, or marked by an admin.
- **Being checked** and **Not checked yet**: anything new, imported, drafted by AI or edited in the admin area until an admin marks it.

## How it is kept honest

`content/checked.json` holds a fingerprint of each item's text at the time it was checked. `npm run db:seed` marks an item Checked only while its text still matches, so an edited file goes back to *Not checked yet*. Anything an admin has edited, hidden or reviewed keeps the admin's choice.

After you have read a changed item again, sign the list:

```bash
npm run check:content
SIGN_CONTENT=1 npm run db:seed
```

Do not sign text nobody has read.
