# Rework

The scripts or the reviewer sent your work back, or a person sent it back at a gate. On a slice's build, the findings are those of the slice's scripts and review, or of verify. Their findings are your
`feedback` input and the rework section of your prompt.

- A person's comments on what they see in the dashboard are blocking until fixed (the repository's UI standard, "What blocks", when its agent files name one).
- Read every finding before you change anything. Group them: real problems, misunderstandings of the spec or the plan, and findings
  you disagree with.
- Fix each real problem at its cause. A failing check is fixed by fixing the code or the test's wrong expectation,
  never by weakening the check.
- A finding you disagree with is answered, not ignored: say in the code change's summary why you left it as it is.
- A criterion marked not met is fixed by making it met, and your summary says again, per criterion id, where it is met.
- A fix that makes or changes a design decision goes into the **Design decisions** section of the code change's
  summary, as on the first build; a finding that a decision is missing from it is fixed there.
- Run the tests of what you fixed before you finish (the scripts step runs the whole suite on your commit), and say in the summary which findings you addressed and how.
- Commit the fixes on the run's branch as new commits; never rewrite the history of the branch.
