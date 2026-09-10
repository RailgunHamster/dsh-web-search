window.__ModuleLoader__.load({
  id: "dsh-web-search",
  factory: (require) => {
    const module = { exports: {} };
    const React = require("react");
    const { createSnapshotStore } = require("@deepseek-ai/dsh-client-store");

    const SETTINGS_NAMESPACE = "web-search";
    const LOCALE_NS = "settings.webSearch";
    const DEFAULT_PROVIDER = "openai-responses";
    const DEEPSEEK_PROVIDER = "deepseek-official";

    function normalizeProvider(provider) {
      return provider === DEEPSEEK_PROVIDER ? DEEPSEEK_PROVIDER : DEFAULT_PROVIDER;
    }

    const zh = {
      "webSearch.title": "联网搜索提供方",
      "webSearch.nav": "联网搜索",
      "webSearch.description": "选择 web_search 使用的实时搜索后端；选择会自动保存。",
      "webSearch.responses": "Responses API 原生搜索",
      "webSearch.deepseek": "DeepSeek 原生搜索",
      "webSearch.loading": "正在读取设置…",
      "webSearch.saving": "正在保存…",
      "webSearch.saved": "已保存",
      "webSearch.readonly": "当前设置源为只读，无法保存。",
      "webSearch.unavailable": "当前设置不可用，请检查 Host 设置服务。"
    };

    const en = {
      "webSearch.title": "Web search provider",
      "webSearch.nav": "Web search",
      "webSearch.description": "Choose the live backend used by web_search. Changes save automatically.",
      "webSearch.responses": "Responses API native search",
      "webSearch.deepseek": "DeepSeek native search",
      "webSearch.loading": "Loading settings…",
      "webSearch.saving": "Saving…",
      "webSearch.saved": "Saved",
      "webSearch.readonly": "The current settings source is read-only.",
      "webSearch.unavailable": "The settings are unavailable; check the Host settings service."
    };

    function WebSearchSection({ t, useWebSearch, setProvider }) {
      if (typeof t !== "function" || typeof useWebSearch !== "function" || typeof setProvider !== "function") return null;
      const state = useWebSearch((snapshot) => snapshot);
      const [saving, setSaving] = React.useState(false);
      const [error, setError] = React.useState("");
      const selected = normalizeProvider(state.provider);
      const disabled = saving || state.status !== "ready" || !state.writable;
      const onChange = (event) => {
        const provider = event.target.value;
        setSaving(true);
        setError("");
        Promise.resolve().then(() => setProvider(provider))
          .catch((error) => setError(error?.message ?? String(error)))
          .finally(() => setSaving(false));
      };
      const status = saving ? t("webSearch.saving") : state.status === "loading" ? t("webSearch.loading") : state.status === "unavailable" ? t("webSearch.unavailable") : !state.writable ? t("webSearch.readonly") : t("webSearch.saved");
      return React.createElement("div", {
        style: {
          maxWidth: "720px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          color: "var(--dsw-alias-label-primary)"
        }
      },
      React.createElement("h2", {
        style: {
          margin: "0",
          fontSize: "16px",
          fontWeight: "500",
          lineHeight: "24px"
        }
      }, t("webSearch.title")),
      React.createElement("p", {
        style: {
          margin: "0",
          color: "var(--dsw-alias-label-tertiary)",
          fontSize: "14px",
          lineHeight: "22px"
        }
      }, t("webSearch.description")),
      React.createElement("label", {
        style: {
          display: "flex",
          flexDirection: "column",
          gap: "6px",
          marginTop: "8px",
          fontSize: "14px",
          lineHeight: "22px"
        }
      }, t("webSearch.title"),
      React.createElement("select", {
        value: selected,
        disabled,
        onChange,
        "aria-label": t("webSearch.title"),
        style: {
          boxSizing: "border-box",
          width: "100%",
          maxWidth: "420px",
          minHeight: "38px",
          border: "1px solid var(--dsw-alias-border-l2)",
          borderRadius: "8px",
          color: "var(--dsw-alias-label-primary)",
          background: "var(--dsw-alias-bg-layer-1)",
          padding: "8px 12px",
          font: "inherit"
        }
      },
      React.createElement("option", { value: DEFAULT_PROVIDER }, t("webSearch.responses")),
      React.createElement("option", { value: DEEPSEEK_PROVIDER }, t("webSearch.deepseek")))),
      React.createElement("span", {
        role: "status",
        "aria-live": "polite",
        style: {
          color: "var(--dsw-alias-label-secondary)",
          fontSize: "12px",
          lineHeight: "18px"
        }
      }, error || status));
    }

    const inject = [
      "slots",
      "locale",
      "settingsScope"
    ];

    function apply(ctx) {
      const state = createSnapshotStore({
        provider: DEFAULT_PROVIDER,
        status: "loading",
        writable: false
      });
      const scope = ctx.settingsScope.bind({ namespace: SETTINGS_NAMESPACE });
      const sync = () => {
        const snapshot = scope.getSnapshot();
        const value = snapshot.value;
        const next = {
          provider: normalizeProvider(typeof value?.provider === "string" ? value.provider : DEFAULT_PROVIDER),
          status: snapshot.status,
          writable: snapshot.writable === true
        };
        const prev = state.getSnapshot();
        if (prev.provider === next.provider && prev.status === next.status && prev.writable === next.writable) return;
        state.set(next);
      };
      ctx.effect(() => scope.subscribe(sync), "web-search: settings subscription");
      sync();
      ctx.effect(() => ctx.locale.register(LOCALE_NS, { zh, en }), "web-search: settings copy");
      const t = ctx.locale.bind(LOCALE_NS);
      ctx.slots.inject("settings.section", () => ctx.slots.register({
        name: "settings.section",
        id: "web-search",
        order: 30,
        label: () => t("webSearch.nav"),
        inject: () => ({
          hooks: { webSearch: state },
          setProvider: (provider) => scope.set("provider", provider),
          t
        })
      }, WebSearchSection));
    }

    module.exports = { apply, inject };
    return module.exports;
  }
});
