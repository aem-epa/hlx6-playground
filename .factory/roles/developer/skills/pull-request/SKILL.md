---
name: pull-request
description: How to write the title and description of the pull request publish_changes opens. Open it on the publish step.
---

# Writing the pull request

A person reads the pull request before approving the merge, often without the run's other artifacts at hand. Write it
for them.

## Title

One line, at most about 70 characters, in the imperative, saying what the change does for the project: "Show the run's
usage in factory status", not "Changes to status.ts" or "Task 42".

## Description

In this order, in markdown, short:

1. **What and why:** two or three sentences on what changed and the task it answers.
2. **How:** the main changes by area, as a short list. Name design documents you changed.
3. **Design decisions:** each decision the change makes, the document and heading changed for it, and whether it is
   expensive to undo (a file format, a database shape, a public interface), as the code change's summary lists them.
   With none, write "None". This section is never left out.
4. **Acceptance criteria:** the final review's table, one row per criterion id with its text and whether it is met,
   so a person sees at a glance what was proven. Left out only when the spec has none.
5. **Verified:** the checks you ran and their results, and anything you could not verify.
6. **Look at:** what a reviewer should check most carefully, and any assumption you made.

Do not paste the plan or the diff; link nothing you cannot see. Never put a secret, a token or the contents of `.env`
in a pull request.
