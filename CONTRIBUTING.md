# Contributing to HLX6 Playground

This repository contains the code for https://main--hlx6-playground--aem-epa.aem.page/.
Page content is authored in Document Authoring at https://da.live/#/aem-epa/hlx6-playground
and stored in hlx6 / SourceBus. See [README.md](README.md) for CMS access and local setup.

## Code Of Conduct

This project adheres to the Adobe [code of conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code. Please report unacceptable behavior to cstaub at adobe dot com.

## Contributor License Agreement

All third-party contributions to this project must be accompanied by a signed contributor license. This gives Adobe permission to redistribute your contributions as part of the project. [Sign our CLA](http://opensource.adobe.com/cla.html)! You only need to submit an Adobe CLA one time, so if you have submitted one previously, you are good to go!

## Things to Keep in Mind

A human maintainer reviews and merges code changes. CMS edits, previewing, and live publication
are separate operations; do not publish content live without explicit approval.

# Before You Contribute

* Check that there is an existing issue in GitHub issues
* Check if there are other pull requests that might overlap or conflict with your intended contribution

# How to Contribute

1. Fork the repository
2. Make some changes on a branch on your fork
3. Create a pull request from your branch

In your pull request, outline:

* What the changes intend
* How they change the existing code
* Any behavior changes or compatibility concerns
* A feature-preview URL demonstrating the change:
  `https://{branch}--hlx6-playground--aem-epa.aem.page/{path}`
* Start the pull request with the GitHub issue ID, e.g. #123

Lastly, please follow the [pull request template](.github/pull_request_template.md) when submitting a pull request!

Each commit message that is not part of a pull request:

* Should contain the issue ID like `#123`
* Can contain the tag `[trivial]` for trivial changes that don't relate to an issue



## Coding Styleguides

We enforce a coding styleguide using `eslint`. As part of your build, run `npm run lint` to check if your code is conforming to the style guide. We do the same for every PR in our CI, so PRs will get rejected if they don't follow the style guide.

Run `npm run lint:js` and `npm run lint:css` separately to see both reports when
lint fails. Fix issues in changed code without expanding a task into unrelated lint cleanup.

Auto-fix commands are `npm run lint:js -- --fix` and `npm run lint:css -- --fix`.

# How Contributions get Reviewed

One of the maintainers will look at the pull request within one week. Feedback on the pull request will be given in writing, in GitHub.

# Deployment

This is a private npm package, not an npm release. AEM Code Sync serves code from
GitHub branches. Review changes on their feature-preview URL before merging to `main`.
The published-content endpoint is https://main--hlx6-playground--aem-epa.aem.live/.

