import z from "@deepseek-ai/schemastery";
import { credentialRef } from "@deepseek-ai/dsh-credentials";
import { launchEnvironmentOf } from "@deepseek-ai/dsh-launch-environment";
import { installSettingsSection, settingsNamespace } from "@deepseek-ai/dsh-settings";
import { WebError } from "@deepseek-ai/dsh-web";

const name = "dsh-web-search";
const inject = ["web"];
const SETTINGS_NAMESPACE = settingsNamespace("web-search");
const SELECTED_PROVIDER_ID = "dsh-web-search-selected";
const RESPONSES_PROVIDER = "openai-responses";
const LEGACY_RESPONSES_PROVIDER = "niumacode-luna";
const DEEPSEEK_PROVIDER = "deepseek-official";
const DEFAULT_PROVIDER = RESPONSES_PROVIDER;

const Config = z.object({
  provider: z.union([RESPONSES_PROVIDER, DEEPSEEK_PROVIDER, LEGACY_RESPONSES_PROVIDER]).default(DEFAULT_PROVIDER),
  responsesApiKeyEnv: z.string().role("credential-ref").default("OPENAI_API_KEY"),
  responsesBaseURL: z.string().default("https://api.openai.com/v1"),
  responsesModel: z.string().default("gpt-4o"),
  responsesMaxTokens: z.number().step(1).min(16).default(1024),
  deepseekApiKeyEnv: z.string().role("credential-ref").default("DEEPSEEK_API_KEY"),
  deepseekBaseURL: z.string().default("https://api.deepseek.com/anthropic/v1"),
  deepseekModel: z.string().default("deepseek-v4-flash"),
  deepseekApiVersion: z.string().default("2023-06-01"),
  deepseekMaxTokens: z.number().step(1).min(1).default(4096),
  deepseekMaxUses: z.number().step(1).min(1).default(5)
});

function selectedProvider(config) {
  return config?.provider === DEEPSEEK_PROVIDER ? DEEPSEEK_PROVIDER : RESPONSES_PROVIDER;
}

function throwIfAborted(signal) {
  if (signal?.aborted === true) throw new WebError("Web search aborted", "WEB_ABORTED");
}

async function resolveApiKey(ctx, environmentName, signal) {
  throwIfAborted(signal);
  const ref = credentialRef(environmentName);
  const credentials = ctx.get("credentials");
  if (credentials !== undefined) {
    const resolved = await credentials.resolve(ref);
    throwIfAborted(signal);
    if (resolved?.value !== undefined && resolved.value.length > 0) return resolved.value;
  }
  const ambient = launchEnvironmentOf(ctx).get(ref);
  if (ambient?.value !== undefined && ambient.value.length > 0) return ambient.value;
  throw new WebError(`Web search has no API key for "${environmentName}"`, "WEB_PROVIDER_CREDENTIAL_MISSING");
}

async function responseError(response, label) {
  let detail;
  try {
    const body = await response.json();
    detail = body?.error?.message ?? body?.message;
  } catch {
    detail = undefined;
  }
  const suffix = typeof detail === "string" && detail.length > 0 ? `: ${detail}` : "";
  return new WebError(`${label} (HTTP ${response.status})${suffix}`, "WEB_PROVIDER_ERROR");
}

function sourceFromCitation(annotation) {
  if (typeof annotation?.url !== "string" || annotation.url.length === 0) return undefined;
  return {
    url: annotation.url,
    ...typeof annotation.title === "string" && annotation.title.length > 0 ? { title: annotation.title } : {}
  };
}

function mapResponsesPayload(response) {
  if (typeof response !== "object" || response === null || !Array.isArray(response.output)) {
    throw new WebError("Responses web search returned an invalid payload", "WEB_PROVIDER_ERROR");
  }
  const text = [];
  const sources = [];
  const seen = new Set();
  for (const item of response.output) {
    if (item?.type !== "message" || !Array.isArray(item.content)) continue;
    for (const part of item.content) {
      if (typeof part?.text === "string" && part.text.length > 0) text.push(part.text);
      if (!Array.isArray(part?.annotations)) continue;
      for (const annotation of part.annotations) {
        if (annotation?.type !== "url_citation") continue;
        const source = sourceFromCitation(annotation);
        if (source === undefined || seen.has(source.url)) continue;
        seen.add(source.url);
        sources.push(source);
      }
    }
  }
  const content = text.join("\n\n");
  if (content.length === 0 && sources.length === 0) {
    throw new WebError("Responses web search returned no searchable content or citations", "WEB_PROVIDER_ERROR");
  }
  return {
    ...content.length > 0 ? { content } : {},
    sources,
    truncated: false
  };
}

async function searchResponses(ctx, config, request, signal) {
  const apiKey = await resolveApiKey(ctx, config.responsesApiKeyEnv, signal);
  throwIfAborted(signal);
  const endpoint = `${config.responsesBaseURL.replace(/\/+$/, "")}/responses`;
  const response = await fetch(endpoint, {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
      accept: "application/json"
    },
    body: JSON.stringify({
      model: config.responsesModel,
      input: `Perform a web search for the query: ${request.query}`,
      tools: [{ type: "web_search" }],
      max_output_tokens: config.responsesMaxTokens,
      stream: false,
      store: false
    }),
    signal
  });
  if (!response.ok) throw await responseError(response, "Responses web search failed");
  throwIfAborted(signal);
  try {
    return mapResponsesPayload(await response.json());
  } catch (error) {
    if (error instanceof WebError) throw error;
    throw new WebError(`Responses web search returned an unprocessable response: ${String(error)}`, "WEB_PROVIDER_ERROR", { cause: error });
  }
}

function citationSnippets(blocks) {
  const snippets = new Map();
  for (const block of blocks) {
    if (block?.type !== "text") continue;
    for (const citation of block.citations ?? []) {
      if (typeof citation?.url !== "string" || citation.url.length === 0) continue;
      if (typeof citation.cited_text === "string" && citation.cited_text.length > 0 && !snippets.has(citation.url)) {
        snippets.set(citation.url, citation.cited_text);
      }
    }
  }
  return snippets;
}

function mapDeepSeekResponse(response) {
  const blocks = Array.isArray(response?.content) ? response.content : [];
  const resultBlocks = blocks.filter((block) => block?.type === "web_search_tool_result");
  if (resultBlocks.length === 0) {
    throw new WebError("DeepSeek returned no web search result blocks", "WEB_PROVIDER_ERROR");
  }
  const snippets = citationSnippets(blocks);
  const sources = [];
  const seen = new Set();
  for (const block of resultBlocks) {
    for (const item of block.content ?? []) {
      if (item?.type !== "web_search_result" || typeof item.url !== "string" || item.url.length === 0 || seen.has(item.url)) continue;
      seen.add(item.url);
      const snippet = snippets.get(item.url);
      sources.push({
        url: item.url,
        ...typeof item.title === "string" && item.title.length > 0 ? { title: item.title } : {},
        ...snippet !== undefined ? { snippet } : {},
        ...typeof item.page_age === "string" && item.page_age.length > 0 ? { publishedAt: item.page_age } : {}
      });
    }
  }
  return { sources, truncated: false };
}

async function searchDeepSeek(ctx, config, request, signal) {
  const apiKey = await resolveApiKey(ctx, config.deepseekApiKeyEnv, signal);
  throwIfAborted(signal);
  const endpoint = `${config.deepseekBaseURL.replace(/\/+$/, "")}/messages`;
  const response = await fetch(endpoint, {
    method: "POST",
    redirect: "error",
    headers: {
      "x-api-key": apiKey,
      Authorization: `Bearer ${apiKey}`,
      "anthropic-version": config.deepseekApiVersion,
      "content-type": "application/json",
      accept: "application/json"
    },
    body: JSON.stringify({
      model: config.deepseekModel,
      max_tokens: config.deepseekMaxTokens,
      messages: [{
        role: "user",
        content: [{ type: "text", text: `Perform a web search for the query: ${request.query}` }]
      }],
      tools: [{
        type: "web_search_20250305",
        name: "web_search",
        max_uses: config.deepseekMaxUses
      }]
    }),
    signal
  });
  if (!response.ok) throw await responseError(response, "DeepSeek web search failed");
  throwIfAborted(signal);
  try {
    return mapDeepSeekResponse(await response.json());
  } catch (error) {
    if (error instanceof WebError) throw error;
    throw new WebError(`DeepSeek returned an unprocessable response: ${String(error)}`, "WEB_PROVIDER_ERROR", { cause: error });
  }
}

function available(config) {
  if (selectedProvider(config) === RESPONSES_PROVIDER) {
    return typeof config.responsesBaseURL === "string" && URL.canParse(config.responsesBaseURL) && typeof config.responsesModel === "string" && config.responsesModel.length > 0;
  }
  return typeof config.deepseekBaseURL === "string" && URL.canParse(config.deepseekBaseURL) && typeof config.deepseekModel === "string" && config.deepseekModel.length > 0;
}

function apply(ctx, config) {
  let current = () => config;
  installSettingsSection(ctx, SETTINGS_NAMESPACE, Config, config, {
    setSource: (source) => {
      current = source;
    },
    onChange: () => {}
  });
  ctx.web.registerSearchProvider({
    id: SELECTED_PROVIDER_ID,
    available: () => available(current()),
    async search(request, signal) {
      const selected = current();
      const provider = selectedProvider(selected);
      if (provider === RESPONSES_PROVIDER) return searchResponses(ctx, selected, request, signal);
      if (provider === DEEPSEEK_PROVIDER) return searchDeepSeek(ctx, selected, request, signal);
      throw new WebError(`Unknown web search provider "${String(selected.provider)}"`, "WEB_PROVIDER_CONFIGURED_UNAVAILABLE");
    }
  });
}

export { Config, DEFAULT_PROVIDER, RESPONSES_PROVIDER, SETTINGS_NAMESPACE, SELECTED_PROVIDER_ID, apply, inject, name };
