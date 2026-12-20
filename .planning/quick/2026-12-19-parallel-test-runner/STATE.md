# State: 2026-12-19-parallel-test-runner

Status: complete
## Progress

- e61ec87 runner + unit-run-tests (5/5; fails with exit codes ignored or subdirs scanned) + package.json
- 96d6801 split unit-lifecycle: 269 → 106 + 57 + 106; longest file 169 s → 76 s alone
- b52d28d README/CHANGELOG; e387c39 .planning/codebase test docs
- Full npm test: 106/106 pass in 239.6 s with 8 jobs (old chain about 25 min, 101 files)
- --jobs 12: 268 s with 1 failure under load, so 8 stays the default
- Review: no issues
