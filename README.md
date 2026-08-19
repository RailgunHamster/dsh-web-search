# dsh-web-search-luna

Host and Web client plugin for a selectable DeepSeek Harness `web_search` backend.

The Host half registers one `ctx.web` provider named `dsh-web-search-selected`. Its
persisted `web-search-deepseek` setting selects either Niumacode GPT-5.6 Luna native
web search or DeepSeek native web search. The Web client adds a dedicated `Web search`
settings section and saves the selection through the Host settings scope.

Deployment instructions: [DEPLOY.md](DEPLOY.md).
