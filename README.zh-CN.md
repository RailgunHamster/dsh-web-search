# dsh-web-search

`dsh-web-search` 是一个 DeepSeek Harness 网络搜索 provider 选择与路由插件。

它不绑定某个模型。GPT-5.6 Luna 只是其中一个 backend；插件本身负责把 DSH 的
`web_search` 请求路由到当前选中的搜索后端。

英文部署文档：[DEPLOY.md](DEPLOY.md)

## 项目地址

- GitHub: <https://github.com/RailgunHamster/dsh-web-search>
- 本地源码：`%USERPROFILE%\dsh-web-search`

## 功能

插件在 Host 侧注册以下 provider：

```text
dsh-web-search-selected
```

当前内置两个 backend：

- `niumacode-luna`：调用 Niumacode Responses API，使用 `gpt-5.6-luna` 的原生
  `web_search` 工具。
- `deepseek-official`：使用 DeepSeek 原生 web search 协议作为备选。

请求路径如下：

```text
web_search
  -> ctx.web
  -> dsh-web-search-selected
  -> 当前选中的 backend
```

Web Client 提供独立设置页：

```text
Settings -> Web search
```

设置保存在 `web-search` namespace 中。切换后会自动保存，并影响后续搜索请求；
不需要为了切换 provider 重启 DSH。

## 安装

### 使用 DSH 命令安装

```powershell
dsh plugin --profile web add github:RailgunHamster/dsh-web-search
```

安装后重启 Web profile：

```powershell
dsh web
```

### 手动配置 profile

也可以在 Web profile 的 `package.json` 中加入：

```json
{
  "dependencies": {
    "dsh-web-search": "git+https://github.com/RailgunHamster/dsh-web-search.git"
  },
  "dsh": {
    "profile": {
      "bundles": [
        "dsh-web-search"
      ]
    }
  }
}
```

然后执行：

```powershell
cd "$env:USERPROFILE\.dsh\profiles\web"
pnpm install
dsh web
```

插件的 `cordis.patch.yml` 会自动完成以下 composition 修改：

1. 禁用 shipped 的 `web-search-deepseek` provider。
2. 将 `@deepseek-ai/dsh-web` 的 `searchProvider` 指向
   `dsh-web-search-selected`。
3. 把 `dsh-web-search` 插入当前 profile composition。

## 凭据

Luna backend 默认读取：

```text
NIUMACODE_OPENAI_API_KEY
```

DeepSeek backend 默认读取：

```text
DEEPSEEK_API_KEY
```

可以通过 DSH credentials 或启动环境提供。不要把真实 key 写入 Git 仓库、
`settings.yaml`、README 或其他文档。

## 验证

检查 profile composition：

```powershell
dsh --profile web --dump-config | Select-String -Pattern 'searchProvider|web-search-deepseek|web-search'
```

预期看到：

```text
searchProvider: dsh-web-search-selected
web-search-deepseek: disabled: true
web-search: dsh-web-search
```

然后在 DSH 中发起普通 `web_search` 请求。默认 Luna backend 会调用：

```text
POST https://api.niumacode.cc/v1/responses
model: gpt-5.6-luna
tools: [{ "type": "web_search" }]
```

插件会把 Responses API 返回的文本和 `url_citation` 映射为 Harness 的
`content` 和 `sources`。

## 开发与更新

Host 代码或 `cordis.patch.yml` 发生变化后，需要完整重启 DSH Web；之后刷新浏览器。
如果 Web profile 的 Client HMR watcher 正在运行，Client 改动可以热更新，否则也需要
重启并刷新。

不要提交以下内容：

- `node_modules/`
- `.dsh/`
- `settings.yaml`
- credentials 文件
- `.env` 文件
- API key、私钥或 session 数据
