// Browser entry for DSH 0.2.x. Use the Host-backed form so selections survive
// refreshes and stay in sync with edits from another browser.
window.__ModuleLoader__.load({
  id: "dsh-web-search",
  factory: (require) => {
    const { jsx, jsxs } = require("react/jsx-runtime");
    const { SettingsForm, SettingsFormModel, settingsTextField } = require("@deepseek-ai/dsh-client-ui-primitives");
    const NS = "settings.webSearchRouter";
    const en = {
      title: "Web search",
      description: "Choose OpenAI or DeepSeek for web searches.",
      provider: "Search provider",
      hint: "Save to use this provider for subsequent searches. No restart required.",
      openai: "OpenAI Responses",
      deepseek: "DeepSeek",
      unavailable: "The search plugin is not currently available.",
      readOnly: "Settings are read-only on this deployment.",
      saveFailed: "Could not save the provider. Your selection has been kept; try again.",
      save: "Save",
      saving: "Saving…"
    };
    const zh = {
      title: "网页搜索",
      description: "选择使用 OpenAI 或 DeepSeek 进行网页搜索。",
      provider: "搜索后端",
      hint: "保存后，后续搜索将使用所选后端，无需重启。",
      openai: "OpenAI Responses",
      deepseek: "DeepSeek",
      unavailable: "搜索插件当前未加载。",
      readOnly: "本部署的设置为只读。",
      saveFailed: "搜索后端保存失败，已保留你的选择，请重试。",
      save: "保存",
      saving: "保存中…"
    };

    function SearchSettings(props) {
      const { t } = props;
      const state = props.useSearchRouter((snapshot) => snapshot);
      if (props.view === "summary") return t("description");
      const labels = Object.fromEntries(["unavailable", "readOnly", "saveFailed", "save", "saving"].map((key) => [key, t(key)]));
      return jsx(SettingsForm, {
        labels, state, onSave: props.save, onDiscard: props.discard,
        children: jsxs("div", {
          style: { display: "grid", gap: 8 },
          children: [
            jsx("label", { htmlFor: "dsh-search-provider", children: t("provider") }),
            jsxs("select", {
              id: "dsh-search-provider",
              "aria-describedby": "dsh-search-provider-hint",
              value: state.provider.text === "deepseek-official" ? "deepseek-official" : "openai-responses",
              disabled: !state.available || !state.writable || state.saving,
              onChange: (event) => props.edit("provider", event.target.value),
              style: { font: "inherit", padding: "8px 12px", borderRadius: 8, color: "inherit", backgroundColor: "var(--bg-primary, Canvas)", border: "1px solid var(--border-color, #8886)", width: "100%" },
              children: [
                jsx("option", { value: "openai-responses", children: t("openai") }),
                jsx("option", { value: "deepseek-official", children: t("deepseek") })
              ]
            }),
            jsx("p", { id: "dsh-search-provider-hint", style: { margin: 0, opacity: 0.7, fontSize: 13 }, children: t("hint") })
          ]
        })
      });
    }

    function apply(ctx) {
      const t = ctx.locale.bind(NS);
      ctx.effect(() => ctx.locale.register(NS, { en, zh }), "web-search: dictionaries");
      const form = new SettingsFormModel(ctx.configForms.get("web-search"), [settingsTextField("provider")]);
      const store = form.bind(() => ({ ...form.shell(), provider: form.field("provider") }));
      ctx.effect(() => () => form.dispose(), "web-search: form subscription");
      ctx.effect(() => ctx.configForms.whileServed(["web-search"], () => ctx.slots.inject("plugins.item", () => ctx.slots.register({
        name: "plugins.item", id: "dsh-web-search", order: 40,
        label: () => t("title"), locale: NS,
        inject: () => ({ hooks: { searchRouter: store }, ...form.actions() })
      }, SearchSettings))), "web-search: settings page");
    }

    return { apply, inject: ["slots", "locale", "configForms"] };
  }
});
