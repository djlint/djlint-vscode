# djLint for VS Code

The VS Code extension for [djLint](https://github.com/djlint/djLint). It runs a djLint it finds on the computer or the bundled one, which runs in Pyodide, also in the browser. A wrong finding or wrong formatting is usually a bug in djLint itself: fix it there.

## Commands

```sh
npm ci
# Skips the tests with a real djLint unless it's on PATH (uv tool install djlint),
# and those with the bundled one until npm run assets && npm run esbuild-worker have run
npm test
npx vitest run src/__tests__/linter.test.ts
npx oxlint                   # lints and checks types
uvx prek run --all-files     # the other linters and formatters
uv run pytest                # the Python code
# The tests in a real VS Code need the bundle first. On Linux without a display, start the last one with xvfb-run -a
npm run assets && npm run esbuild-base && npm run esbuild-worker && npm run test:e2e
```

## Conventions

- A setting for a djLint option is in `package.json`, every `package.nls*.json` and `src/args.ts`. Its description repeats the first paragraph of the option in djLint's `docs/src/data/configuration.json`, in each language, and then says which djLint it requires.
- A new language id goes in `djlint.formatLanguages` and `configurationDefaults` in `package.json`, and in the example in `README.md`.
- Text shown to users goes through `vscode.l10n.t` with a literal string and into every `l10n/bundle.l10n*.json`.
- `src/extension.ts` is for the desktop and `src/extension.web.ts` for the browser. Code that both share may import `node:path`, which the web build replaces, and no other Node module.
- Private members are `#private`.
- The esbuild targets follow the VS Code version in `engines`. Leave them alone.
- `build/minify_python.py` is the same code as `npm/minify_python.py` in djLint. Change both.
- `CHANGELOG.md` entries go under `[Unreleased]` and say what users notice. The maintainer updates the bundled djLint after each release of it.

## Code

- Match the code around it. Names of variables, functions, files, branches and tests are in English.
- Write the least code that solves the problem. First look for what you need in this repository, the standard library and the installed dependencies. Add no options, layers or dependencies nobody asked for.
- Fix the cause in the code that all callers share, not the one case from the report.
- Comments and docstrings describe the code as it is. What it used to do and why you changed it go in the pull request.
- Where the repository has tests, a fix comes with one that fails without it.
- Never get a check green by weakening it: no skipped tests, loosened assertions, suppression comments or lowered limits.
- `prek` skips files Git doesn't track yet and fixes some problems in place. `git add` new files before you run it, and its fixes after.
- Leave out reformatting, renames and version bumps that the change doesn't need. Renovate updates the dependencies.

## Pull requests

- Before you start, look for an open issue or pull request about the same thing. Reproduce the problem on the latest default branch, and check the docs, the tests and the history to see that it isn't intended.
- One problem per pull request.
- The title follows Conventional Commits, as in `fix: keep the last line`. It becomes the title of the one commit your pull request is squashed into.
- Fill in `.github/pull_request_template.md`. Say how you tested the change and what came out, and claim only what you ran. If a tool for one of the commands above is missing, say which checks you skipped.
- Your work ends when the pull request is merged, not when it's opened. If you have to stop earlier, tell the person you work for what is still unanswered. Deal with the reviews of your open pull requests before you open another one.
- Open it from a fork on a personal account and leave "Allow edits by maintainers" on: the maintainer may finish the change in your branch. An organization's fork can't allow that. Fetch before you push, and never force-push over someone else's commits.
- If CI fails, read the log. When your change isn't the cause, say so in a comment with the line that shows it, and don't touch unrelated code to get it green.

## CodeRabbit review

CodeRabbit reviews the pull requests here. Every finding needs a fix or an answer from you, small ones included. If the maintainer has already answered one, that settles it.

1. **Wait for the review.** The `CodeRabbit` check on your last commit usually takes 2 to 15 minutes. Only the title `Finished` means it reviewed that commit, and `No files to review` that there's nothing to wait for. A skipped, paused or rate-limited review doesn't fail the check, so read the title. To ask for the missing review, post a comment with nothing in it but `@coderabbitai review`. After a rate limit, wait first: CodeRabbit's comment says how long. Drafts get no review until they're marked ready.
2. **Read every finding.** Most are inline threads, which `gh pr view --comments` leaves out. Others are only in the text of the review: "Additional comments", architecture, security and lines outside the diff. Those have no thread and are easy to miss.
3. **Check each one against the code.** CodeRabbit is often right and sometimes wrong, so reproduce the problem before you change anything. If it's right, fix the cause, add a test and look for the same mistake in the rest of your change. If it's wrong or not worth it, leave the code alone and have a reason ready.
4. **Push the fixes of one round together.** Every push starts a new review, and after about five of them CodeRabbit pauses.
5. **Reply in every thread, in English.** Say what you changed and in which commit, or why you leave it as it is. Answer the findings without a thread in one pull request comment that starts with `@coderabbitai`. CodeRabbit resolves the thread, argues back, or accepts your reason and leaves the thread open. Only a new argument needs a new answer. Leave the resolving to CodeRabbit, and never post `@coderabbitai resolve`: it closes every thread, answered or not.
6. **Start again from step 1.** The pull request is ready to merge when the review of your last commit is over with nothing new, every finding is fixed or answered, and CI is green.

The commands below need Bash and the [GitHub CLI](https://cli.github.com), signed in. If you don't have them, use the GitHub tools you do have, or read `commits/SHA/check-runs?check_name=CodeRabbit`, `pulls/NUMBER/reviews` and `pulls/NUMBER/comments` under `https://api.github.com/repos/djlint/djlint-vscode/`. That works without signing in, up to 60 requests an hour, but doesn't show which threads are resolved. Reviews and comments come 30 to a page: add `?per_page=100` and follow the `Link` header. If you can't post replies, give them to the person you work for to post.

```sh
PR=123
# Step 1: the state and title of the check on the last commit
SHA=$(gh pr view $PR -R djlint/djlint-vscode --json headRefOid --jq .headRefOid)
gh api "repos/djlint/djlint-vscode/commits/$SHA/check-runs?check_name=CodeRabbit" --jq '.check_runs[] | .status + ": " + .output.title'
# Step 2: the text of each review, with the commit it's about. CLEAN drops most of CodeRabbit's HTML and the blank lines, but not in code
CLEAN='gsub("(?s)(?<code>`{4}.*?`{4}|`{3}.*?`{3}|~{3}.*?~{3}|`[^`\\n]+`)|<!--.*?-->|</?(?:a|br|dd|details|dl|img|li|ol|picture|source|strong|sub|summary)\\b[^>]*>"; .code // "") | gsub("(?s)(?<code>`{4}.*?`{4}|`{3}.*?`{3}|~{3}.*?~{3})|\\n\\s*\\n"; .code // "\n")'
gh api --paginate repos/djlint/djlint-vscode/pulls/$PR/reviews \
  --jq '.[] | select(.user.login == "coderabbitai[bot]" and .body != "") | "=== " + .commit_id[:8] + (.body | sub("(?s)^(?<text>.*)Review info</summary>.*"; .text) | '"$CLEAN"')'
# Step 2: the open threads
gh api graphql --paginate -f url=https://github.com/djlint/djlint-vscode/pull/$PR -f query='query($url: URI!, $endCursor: String) { resource(url: $url) { ... on PullRequest {
  reviewThreads(first: 100, after: $endCursor) { pageInfo { hasNextPage endCursor }
    nodes { isResolved path line comments(first: 100) { nodes { databaseId author { login } body } } } } } } }' \
  --jq '.data.resource.reviewThreads.nodes[] | select(.isResolved | not) | "=== \(.path):\(.line)", (.comments.nodes[] | "[\(.databaseId)] \(.author.login): " + (.body | '"$CLEAN"'))'
# Step 5: reply in a thread, with the number of its first comment
gh api repos/djlint/djlint-vscode/pulls/$PR/comments/NUMBER/replies -f body='Fixed in 1a2b3c4: ...'
```

If a command prints an error, run it again. Its empty output doesn't mean there are no findings.
