# DSH 0.1.7 / 0.2.0 compatibility

DSH 0.1.7 removed the settings-namespace API that 0.3.0 was built on. `settings.installSection(...)` no longer exists (the `settings` service became `SettingsForms` over profile entries), and the client `settingsScope` service is gone. On 0.1.7-rc.2 and 0.2.0-rc.2 the host half of 0.3.0 still registers the search provider, but the client half waits for `settingsScope` forever, and a pending client plugin blocks the whole Web UI with "Failed to load plugins".

Version 0.4.0 follows the new model:

- `provider` is `.volatile()`, the same scope the old settings page edited. DSH lists it in the generic plugin settings form for the `web-search` entry, writes the choice to the profile's `cordis.patch.yml` and applies it to the next search without remounting. The other fields are ordinary config.
- The client half (`lib/client.js`) and every client-only peer are removed; the package no longer declares `dsh.client`.
- `@deepseek-ai/schemastery` becomes a dependency on `^3.18.4`, the first release with `.volatile()`, instead of a `*` peer that resolved to whatever the profile hoisted.
- The `@deepseek-ai/dsh-settings` peer is replaced with `@deepseek-ai/dsh: >=0.1.7-rc.1`, so the DSH 0.1.7+ startup peer check refuses to load 0.4.0 on an older host.

DSH 0.1.7+ imports `$DSH_HOME/settings.yaml` once, on the first boot, by writing each section to the entry of the same id through the settings forms, then renames the file to `settings.yaml.imported`. Only volatile fields are accepted, so the old `web-search:` section (just `provider`) is carried over only if 0.4.0 is already installed at that boot; with 0.3.x it is rejected and stays in `settings.yaml.imported`. In that case restate the selection as `provider` on the profile's `web-search` entry. The import rewrites the entry, so comments inside it are dropped.

Verified on Windows on 2026-09-29 with the official DSH CLI 0.2.0-rc.2 in an isolated home holding the full user Web composition (escalation-tolerance, dsh-codex 0.4.0, dsh-grok-adaptation, dsh-view-state, dsh-agent-teams). The Web process started with no entry reported as not activated, and the browser UI loaded with a clean console. `settings/describe` listed `web-search` as `applies: live` with only `provider`, reading `deepseek-official` from the profile patch over the bundle default. A later boot of the same home with a legacy `settings.yaml` holding `web-search: { provider: openai-responses }` renamed the file and wrote that provider into the profile's `web-search` entry. No live search request was made.
