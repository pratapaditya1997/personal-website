---
description: Run an isolated code-review subagent on current changes or a commit
argument-hint: "[target or focus, e.g. staged | HEAD | main..HEAD]"
---
Use the `subagent` tool with `agent: "reviewer"` and `agentScope: "project"` to review my changes.

Review target / focus: ${@:-auto-detect (staged changes first, then unstaged changes, otherwise HEAD commit)}.

Present the reviewer's findings clearly. Do not modify any files unless I ask you to fix something afterward.
