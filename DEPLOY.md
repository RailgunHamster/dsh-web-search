# Deploying dsh-web-search

Standalone DeepSeek Harness plugin. It replaces the shipped DeepSeek web-search route with a selectable provider router.

## What the plugin provides

The plugin registers `dsh-web-search-selected` in `ctx.web` and supports two backends:

- `openai-responses`: OpenAI Responses API with the native `web_search` tool.
- `deepseek-official`: DeepSeek native search protocol as a fallback.

Version 0.4.2 requires DSH 0.2.0-rc.2 or later and provides a dedicated **Plugins → Web search** card. Its browser entry uses `configForms` / `SettingsFormModel`; select a backend and click **Save**. The `provider` field remains volatile and applies without a restart.

## Repository contents

- `lib/client.js`: dedicated bilingual search settings card, mounted while the Host serves `web-search`.
- `lib/index.js`: Host provider, credentials lookup, Responses API request, and the Config schema (only `provider` is volatile).
- `cordis.patch.yml`: disables the shipped DeepSeek search row, selects the custom provider, and inserts this plugin into the composition.
- `dsh.plugin.json`: DSH plugin metadata.
- `package.json`: package and DSH bundle metadata.

Do not commit a DSH profile's `node_modules`, `settings.yaml`, `cordis.patch.yml`, credentials file, API keys, or session storage.

## Install from a Git remote

The target DSH installation needs a Web profile. The commands below assume the profile is `%USERPROFILE%\.dsh\profiles\web` on Windows and that this repository is published at `https://github.com/RailgunHamster/dsh-web-search.git`.

1. Add the plugin as a profile dependency:

   ```json
   {
     "dependencies": {
       "dsh-web-search": "git+https://github.com/RailgunHamster/dsh-web-search.git"
     }
   }
   ```

2. Add the package to `dsh.profile.bundles`:

   ```json
   {
     "dsh": {
       "profile": {
         "bundles": [
           "@deepseek-ai/dsh-base",
           "@deepseek-ai/dsh-web-app",
           "dsh-web-search"
         ]
       }
     }
   }
   ```

   Keep any other bundles already used by the profile.

3. Install the profile dependencies:

   ```powershell
   cd "$env:USERPROFILE\.dsh\profiles\web"
   pnpm install
   ```

4. Set credentials through the DSH credential mechanism or the launching environment. The defaults are:

   ```powershell
   $env:OPENAI_API_KEY = "<Responses API key>"
   $env:DEEPSEEK_API_KEY = "<optional DeepSeek fallback key>"
   ```

   Point `responsesBaseURL` / `responsesModel` at whichever OpenAI-compatible Responses endpoint actually offers `web_search`, in the profile's `cordis.patch.yml` `web-search` entry. Do not put keys in this repository or in the patch.

5. Start the Web profile:

   ```powershell
   dsh web
   ```

   Open `http://127.0.0.1:3080`, refresh the page, and open **Plugins → Web search**, pick the backend and save.

## Verify the deployment

```powershell
dsh --profile web --dump-config | Select-String -Pattern 'searchProvider|fetchProvider|web-search-deepseek|web-search'
```

The output should show:

```text
searchProvider: dsh-web-search-selected
fetchProvider: http
web-search-deepseek: disabled: true
web-search: dsh-web-search
```

Then run a normal `web_search` request. With the default selection, the request is sent to `{responsesBaseURL}/responses` with `tools: [{ "type": "web_search" }]`.

The provider returns the model's text and `url_citation` annotations as Harness `content` and `sources`. Selecting DeepSeek in the settings form writes `provider: deepseek-official` to the profile's `web-search` entry and changes the next search operation without a process restart.

## Updating the plugin

Host changes require a DSH Web restart, then a browser refresh. Keep the provider id, the `web-search` entry id, and `cordis.patch.yml` entries synchronized when changing the package name or moving the repository.
