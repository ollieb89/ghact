# ⚡ ghact — GitHub Actions CLI Toolkit

Lint your GitHub Actions workflows from the command line. Catch security issues, deprecated commands, and common mistakes locally before pushing.

## Install

```bash
npm install -g ghact
```

## Usage

```bash
cd your-project
ghact
```

Output:
```
⚠️ .github/workflows/ci.yml:14 [WL001] Unpinned action: actions/setup-node@v4
❌ .github/workflows/deploy.yml:8 [WL003] pull_request_target + checkout of PR head is exploitable
⚠️ .github/workflows/ci.yml:31 [WL002] Deprecated GitHub command detected

3 files scanned. 3 issues found (1 error).
```

## Checks

| Code | What | Severity |
|------|------|----------|
| WL001 | Unpinned actions | Warning |
| WL002 | Deprecated commands | Warning |
| WL003 | pull_request_target exploit | Error |
| WL004 | Overly broad permissions | Info |
| WL005 | Secret exposure | Error |

## Part of the Toolkit

- **ghact** — CLI workflow linting
- [workflow-guardian](https://github.com/marketplace/actions/workflow-guardian) — CI workflow linting
- [Workflow Linter](https://github.com/ollieb89/workflow-linter-vscode) — VS Code extension
- [test-results-reporter](https://github.com/ollieb89/test-results-reporter) — aggregate test results
- [pr-size-labeler](https://github.com/ollieb89/pr-size-labeler) — auto-label PRs by size

## License
MIT
