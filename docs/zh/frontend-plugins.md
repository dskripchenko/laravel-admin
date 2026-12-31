---
title: 前端插件
audience: developer
status: stable
locale: zh
translated_from: en/frontend-plugins.md
translated_at: 2026-12-29
---

# 前端插件

插件包可以附带一个脚本和一个样式表，在面板内部运行：悬浮助手、反馈小部件、
统计标签等。面板在自己的 bundle 之后加载它们，只提供一个精简的上下文和一条带类型的
事件总线，其余内容（store、Vue、UI 组件库）一概不开放。

这与[前端扩展](frontend-extension.md)不是一回事。那一页面向把面板与自己的 Vue
组件一起构建的宿主项目。前端插件不需要宿主做构建：它是由包发布的现成脚本。

## 1. PHP 一侧

除了 `AdminPlugin` 之外，再实现 `ProvidesFrontend`，就能告诉面板要加载什么、
传递什么：

```php
use Dskripchenko\LaravelAdmin\Admin;
use Dskripchenko\LaravelAdmin\Plugin\AdminPlugin;
use Dskripchenko\LaravelAdmin\Plugin\ProvidesFrontend;
use Illuminate\Http\Request;

final class HelperPlugin implements AdminPlugin, ProvidesFrontend
{
    public function name(): string { return 'helper'; }
    public function version(): string { return '1.0.0'; }
    public function register(): void {}
    public function boot(Admin $admin): void {}

    public function frontendAssets(): array
    {
        return [
            'js' => ['/vendor/helper/helper.js'],
            'css' => ['/vendor/helper/helper.css'],
        ];
    }

    public function frontendConfig(?Request $request = null): array
    {
        return ['greeting' => '你好'];
    }
}
```

- 外壳页面把脚本输出为带 CSP nonce 的 `<script type="module">`，把样式表输出为
  `<link>`，位置在面板自身资源之后，因此面板的 bundle 先运行。只会询问当前正在渲染的
  那个面板的插件（见[多个面板](integration.md#4-多个面板)）。
- `frontendConfig()` 在页面中以 `bootstrap.extensions[name]` 到达，在脚本中就是
  `ctx.config`。它必须可以序列化为 JSON，且不得包含机密：页面源码会向每一个能打开面板的人
  展示它。空数组会以 `[]` 传递，所以读取时请做好防御。
- 如果没有任何插件提供前端，`bootstrap.extensions` 不存在，页面的渲染与以前完全一致。
- 方法抛出异常的插件会被 `report()` 记录并跳过。一个损坏的扩展不会拖垮面板。

## 2. 发布资源

在插件包的服务提供者中，用标签 `ProvidesFrontend::PUBLISH_TAG`（即字符串
`admin-plugin-assets`）注册构建好的文件：

```php
public function boot(): void
{
    $this->publishes(
        [__DIR__.'/../public' => public_path('vendor/helper')],
        [ProvidesFrontend::PUBLISH_TAG, 'helper-assets'],
    );
}
```

`php artisan admin:publish` 会把它们与面板的 bundle 一并复制，`admin:install` 运行的也是
同一条命令。保留了 composer 钩子（`post-update-cmd`）的宿主因此在每次更新时都会刷新插件的文件，
不需要为插件另加步骤。即使 `public/vendor/admin` 是由 `admin:link` 创建的符号链接，插件的文件也照常发布。

发布并非必须：`frontendAssets()` 返回的是普通 URL，所以 CDN 地址或宿主自己的 Vite 构建产物同样可用。

## 3. 浏览器一侧

脚本在面板的 bundle 之后作为模块加载，并通过向队列追加一项来安装自己：

```js
// helper.js
;(window.__ADMIN_PLUGINS__ ??= []).push({
  name: 'helper',
  api: 1,
  install(ctx) {
    const stop = ctx.events.on('toast', ({ level }) => {
      if (level === 'success') console.log(ctx.config?.greeting)
    })

    // 可选：返回一个撤销一切的函数，这样无需刷新页面就能关闭插件。
    return () => stop()
  },
})
```

- 加载顺序无关紧要。面板启动时会安装队列中已有的项，并把该数组替换为一个对象，
  其 `push` 会立即安装。无论哪种方式，插件都恰好安装一次。
- `api` 是插件所针对的前端 API 主版本号。这个面板使用 `1`。针对其他主版本的插件不会被安装，
  控制台会给出提示。
- 插件需要 `name` 和 `install()` 函数。同名的第二个插件会被忽略。抛出异常的
  `install()` 会被记入日志，不影响其他插件。
- 类型从包的入口导出：`AdminFrontendPlugin`、`AdminPluginContext`、`adminEvents` 和
  `ADMIN_FRONTEND_API`。

## 4. 上下文

`install()` 会收到 `ctx`。会变化的属性在你使用的那一刻才读取，因此总是反映当前状态。

| 成员 | 内容 |
| --- | --- |
| `api` | 面板所用的前端 API 主版本号。 |
| `config` | PHP 一侧给出的 `bootstrap.extensions[name]`，没有则为 `null`。 |
| `events` | 事件总线，见下文。 |
| `user` | 当前登录者的 `{ name, locale }`，在登录页为 `null`。 |
| `session` | `{ authenticated, impersonating, rolePreview }`，供在登录之后才启动的插件使用。 |
| `theme` | `'light'` 或 `'dark'`。 |
| `locale` | 面板当前的语言环境。 |
| `page` | 当前页面的类型：`resource`、`screen`、`dashboard`、`settings`、`profile`、`login`、`forbidden`、`notFound` 或 `other`。第一次导航结束之前为 `null`。 |
| `base` | 面板的挂载路径，例如 `/admin`。 |
| `panel` | 面板的 id，或 `null`。 |
| `t(key, fallback?)` | 面板的翻译函数。没有译文的键在传入 `fallback` 时返回 `fallback`。 |
| `search.open()` | 像快捷键一样打开 ⌘K 面板。在没有面板的页面（登录页）不执行任何操作。不接受文本：插件无法填入查询内容。 |
| `warn(message)` | 带插件名前缀的控制台警告。 |

### `ctx.config` 跟随登录的人

在登录表单上打开的页面携带的是访客的配置。用户可以不刷新页面就登录，此时页面的
`bootstrap.extensions` 已经过时：PHP 一侧可能对已登录用户给出不同的答复。因此每次登录之后，
面板都会在后台读取 `GET /system/bootstrap`（`request:start` 会用 `background: true` 标记这个请求），
替换 `ctx.config` 返回的内容，并发出 `config:change`。请在这个处理函数中重新读取 `ctx.config`。

- 退出登录本身不会改变任何东西。请监听 `auth:change`，以清除你向已离开的人展示过的内容。
- 读取失败时保留先前的配置，并在控制台给出警告。
- 在更新的请求、退出登录或插件拆除之后才到达的响应会被丢弃。
- 没有安装任何插件时，面板不会去询问。登录之后第一个安装的插件会在那时读取配置。

## 5. 事件

`ctx.events.on(name, handler)` 订阅一个事件，并返回用于取消订阅的函数。
`ctx.events.onAny((name, payload) => ...)` 订阅全部事件，适合日志工具。

| 事件 | 载荷 | 时机 |
| --- | --- | --- |
| `navigation:start` | 无 | 导航开始。 |
| `navigation:end` | 无 | 导航结束。 |
| `page:enter` | `{ kind }` | 显示该类型的页面（即 `ctx.page` 的取值）。 |
| `request:start` | `{ id, background }` | 向面板 API 的请求开始。`background` 标记面板自己的轮询：状态指示器、仪表盘的自动刷新、铃铛的未读数、菜单计数器以及对 bootstrap 的读取。 |
| `request:end` | `{ id, ms, ok, error?, timing? }` | 请求结束。`error` 为 `network`、`unauthenticated`、`forbidden`、`notFound`、`validation` 或 `server`。`timing` 是服务器自身的耗时，见下文。 |
| `toast` | `{ level }` | 出现一条提示：`success`、`error`、`warning` 或 `info`。 |
| `download:start` | 无 | 面板开始从服务器获取一个文件并保存（资源列表的导出）。 |
| `download:end` | `{ ok }` | 文件已保存，或这次尝试失败。 |
| `confirm:open` | `{ destructive, origin }` | 确认框打开。`origin` 为 `dialog` 或 `action`（资源操作）。 |
| `confirm:close` | `{ accepted }` | 确认框关闭。 |
| `reveal:open` | 无 | 只显示一次某个值（新令牌、密码）的对话框打开。 |
| `reveal:close` | 无 | 它关闭。 |
| `search:open` | 无 | 全局搜索打开。 |
| `search:close` | 无 | 它关闭。 |
| `search:results` | `{ count, empty }` | 一次搜索有了结果。 |
| `field:focus` | `{ sensitive, kind }` | 某个控件获得焦点。`kind` 为 `text`、`password` 或 `other`。 |
| `field:blur` | 无 | 它失去焦点。 |
| `auth:change` | `{ authenticated, impersonating, rolePreview }` | 登录、退出，或会话标志发生变化。 |
| `theme:change` | `{ theme }` | 主题切换。 |
| `locale:change` | `{ locale }` | 语言环境切换。 |
| `config:change` | 无 | 登录之后 `ctx.config` 被重新读取。 |
| `notifications:change` | `{ unread, added, level }` | 铃铛的未读数被重新读取且发生了变化。`added` 是相对上次计数的增量（数目减少时为 0），`level` 是新增通知中最严重的级别（`info`、`success`、`warning`、`error`），没有新增时为 `null`。页面打开时带来的数目不算事件。 |
| `status:change` | `{ key, status }` | 顶栏的某个指示器改变了状态（`ok`、`warning`、`error`、`unknown`）。`key` 是其所属包给它起的标识。第一个不是 `ok` 的状态同样是事件。 |
| `import:progress` | `{ state }` | 面板自己对文件的导入：开始时为 `running`，随后为 `done` 或 `failed`。 |

下载事件针对面板向服务器请求的文件。浏览器通过链接获取的文件（带 `download` 的操作）以及在页面中生成的快照（仪表盘的 JSON 导出）不会上报。事件中永远不含文件名、URL 或大小。

信号类事件只带数字和级别。`notifications:change` 从不带通知的标题、正文或地址，`status:change` 从不带指示器的标签、详情或地址，这些都留在面板里。标签页可见时，铃铛每隔 `admin.navigation.poll_interval` 秒被轮询一次（默认 60，设为 0 则关闭），因此 `notifications:change` 能跟上人们工作时到达的通知。`import:progress` 只针对面板自己的导入：宿主若拦截 `@import` 并运行自己的向导，则不会发出这些事件。

`request:end` 的 `timing` 取自响应的 `Server-Timing` 头（由 `laravel-telemetry` 包写入）。它是
`{ total, db?, dbCount?, http? }`，单位为毫秒，精确到十分之一：`total` 是应用耗时（`app`
指标），`db` 是数据库耗时，`dbCount` 是其查询数，`http` 是服务器发出的 HTTP 调用耗时。只要有
`timing`，就一定有 `total`；其余字段只在服务器发送时才有，访客或处于 `total` 模式的服务器只得到
`total`。没有该头或没有 `app` 指标的响应没有 `timing`。其他指标和任何描述文字都会被丢弃，所以该字段只含数字。
长度超过 2000 个字符的头不会被读取。失败的响应只要带有该头，也会带 `timing`。

这条总线是有意做得很窄的：

- **载荷只含类型和技术性数字。** 绝不包含输入的文本、搜索词、记录或提示的文字。插件无法读取人们写下的内容，
  并且有测试守护这一点。
- **投递是同步的。** 抛出异常的处理函数会被记入控制台，不会阻止面板或其他处理函数。
- **新增事件或字段不会改变 API 版本。** 删除事件或改变其含义才会。

### 敏感字段

`field:focus` 告诉插件，用户即将输入私密内容，助手便可以回避或保持安静。密码输入框始终是
`sensitive`。其他任何字段用 `Field::sensitive()` 标记：

```php
Input::make('passport_number')->sensitive();
Textarea::make('recovery_codes')->sensitive();
```

这个标记通过字段的清单以 `attributes.sensitive` 传递，并在页面上以 `data-sensitive="true"`
出现在字段的外层容器上。它不会改变字段的其他任何行为：校验、存储和渲染都和以前一样。插件看到的是这个标志和控件的类型，
永远看不到控件的值。

### 给提示让出位置

悬浮的插件与面板的提示共用底部角落。提示都在一个带有 `uid-toast-list` 类的元素里，该元素在 `toast`
事件之后的下一个 tick 就已存在于文档中。面板有一个测试锁定这个类名，所以 UI 组件库的更新不可能悄悄把它改掉。
在提示出现时查找它，并让开位置。
