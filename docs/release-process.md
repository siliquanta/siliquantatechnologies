# Phase release process

Create one branch and one PR per phase. Finish the branch before opening its PR. PR validation runs on opening, reopening, ready-for-review or explicit `ci:run` label; no push or synchronize triggers. After changing an open PR, remove and re-add `ci:run` (or reopen) and verify successful checks for its current head before merge. No deployment credentials in PR jobs. No auto-deploy until release phase. Keep main as the integration baseline.
