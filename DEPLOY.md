# Deploying dsh-web-search

Standalone DeepSeek Harness plugin. It replaces the shipped DeepSeek web-search route with a selectable provider router.

## What the plugin provides

The plugin registers `dsh-web-search-selected` in `ctx.web` and supports two backends:

- `openai-responses`: OpenAI Responses API with the native `web_search` tool.
- `deepseek-official`: DeepSeek native search protocol as a fallback.

The browser UI is a dedicated `Settings -> Web search` section. It does not add the control to `Settings -> General`.

## Repository contents

- `lib/index.js`: Host provider, credentials lookup, Responses API request, and settings namespace registration.
- `lib/client.js`: Web settings section and persisted provider selector.
- `cordis.patch.yml`: disables the shipped DeepSeek search row, selects the custom provider, and inserts this plugin into the composition.
- `dsh.plugin.json`: DSH plugin metadata.
- `package.json`: package and DSH bundle metadata.

Do not commit a DSH profile's `node_modules`, `settings.yaml`, credentials file, API keys, or session storage.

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

   Point `responsesBaseURL` / `responsesModel` at whichever OpenAI-compatible Responses endpoint actually offers `web_search`. Do not put keys in this repository or in committed `settings.yaml`.

5. Start the Web profile:

   ```powershell
   dsh web
   ```

   Open `http://127.0.0.1:3080`, refresh the page, and use `Settings -> Web search`.

## Verify the deployment

```powershell
dsh --profile web --dump-config | Select-String -Pattern 'searchProvider|web-search-deepseek|web-search'
```

The output should show:

```text
searchProvider: dsh-web-search-selected
web-search-deepseek: disabled: true
web-search: dsh-web-search
```

Then run a normal `web_search` request. With the default selection, the request is sent to `{responsesBaseURL}/responses` with `tools: [{ "type": "web_search" }]`.

The provider returns the model's text and `url_citation` annotations as Harness `content` and `sources`. Selecting DeepSeek in the settings page persists the choice under the `web-search` settings namespace and changes the next search operation without a process restart.

## Updating the plugin

Host changes require a DSH Web restart. Client changes can be picked up by the client-plugin HMR development path when the profile's Web watcher is running; otherwise restart DSH Web and refresh the browser. Keep the provider id, settings namespace, and `cordis.patch.yml` entries synchronized when changing the package name or moving the repository.
