# DSH 0.1.5 compatibility

Version 0.3.0 adapts this plugin to DSH 0.1.5. The host now installs its namespace through `settings.installSection`, since the old free functions no longer exist. The Web client reads the platform seed `@deepseek-ai/dsh-client-store`, replacing the removed `dsh-client-runtime/client` import. Failed saves are shown in the settings page.

Verified on Windows with the official DSH CLI 0.1.5-rc.1 on 2026-09-11. An isolated home loaded the full user Web composition, including all four custom plugins. The browser opened the search settings, changed Responses to DeepSeek, observed completion, and verified persistence in the isolated `settings.yaml`. The real user's settings and credentials retained their SHA-256 hashes. This checks plugin loading and settings compatibility; it does not claim a paid live search request was made.

Local installation uses a packed artifact at `%USERPROFILE%\.dsh\plugins\packages\dsh-web-search-0.3.0.tgz`, installed with:

```powershell
dsh plugin --profile web add "$env:USERPROFILE\.dsh\plugins\packages\dsh-web-search-0.3.0.tgz"
```

The profile retains its other bundles and dependencies. The artifact is a local build, not a published GitHub release. Package-manager peer warnings can occur because DSH provides host dependencies through its module fallback; the complete host and browser startup, not package-manager resolution alone, is the compatibility check. Always bump the artifact version when changing its contents, then verify the installed files match the source.
