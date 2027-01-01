---
title: 插件 API
audience: developer
status: stable
locale: zh
translated_from: en/plugin-api.md
translated_at: 2026-12-30
---

# 插件 API

插件包可以为面板的 API 添加自己的端点：自有的控制器，工作方式与面板自己的
控制器一致，位于同一个登录之后，并写入面板的 OpenAPI 文档。为此，包不再需要
自己的路由。

这是插件的服务端部分。在浏览器中运行的脚本见[前端插件](frontend-plugins.md)。
两者相互独立，一个插件可以只有其一，也可以两者兼有。

## 1. 声明控制器

除了 `AdminPlugin` 之外，再实现 `ProvidesApi` 的插件，以 `AdminApi::getMethods()`
的格式返回自己的控制器：

```php
use Dskripchenko\LaravelAdmin\Admin;
use Dskripchenko\LaravelAdmin\Permission\Middleware\AdminAccess;
use Dskripchenko\LaravelAdmin\Plugin\AdminPlugin;
use Dskripchenko\LaravelAdmin\Plugin\ProvidesApi;

final class ReportsPlugin implements AdminPlugin, ProvidesApi
{
    public function name(): string { return 'reports'; }
    public function version(): string { return '1.0.0'; }
    public function register(): void {}
    public function boot(Admin $admin): void {}

    public function apiControllers(): array
    {
        return [
            'reports' => [
                'controller' => ReportsController::class,
                'actions' => [
                    'summary' => ['method' => ['get']],
                    'export' => [
                        'method' => ['post'],
                        'middleware' => [AdminAccess::class.':admin.reports.export'],
                    ],
                ],
            ],
        ];
    }
}
```

键就是 URL 段：上面的操作分别响应 `/api/admin/reports/summary` 和
`/api/admin/reports/export`。键由小写字母、数字、`_` 和 `-` 组成，并以字母开头。

- **只询问本面板的插件。** 为 `client` 面板注册的插件，只把控制器加到该面板的
  API，不会加到其他面板（见[多个面板](integration.md#4-多个面板)）。
- **键被占用就是错误。** 内置控制器（`system`、`auth`、`profile`、
  `notifications` 等）、资源的 slug、设置页（`settings_{slug}`）、屏幕，或另一个
  插件的控制器，都可能已经占用了该键。启动会失败，并给出点名插件和键的消息。
  不会有任何东西被悄悄替换。
- **错误的声明同样会中止启动：** 不能作为 URL 段的键、不是现有类的
  `controller`、空的 `actions`。
- **`apiControllers()` 抛出异常的插件**会被 `report()` 记录并跳过，就像抛出异常的
  资源一样。面板继续运行。
- `apiControllers()` 在构建路由时运行，不能依赖请求或数据库。

## 2. 操作得到什么

- **面板的登录和中间件。** 匿名调用得到 `401`，与内置操作相同。面板自己的
  API 中间件同样生效。
- **权限由你自己要求。** 像示例那样，把 `AdminAccess::class.':权限'` 加入操作的
  `middleware`。
- **放弃保护必须显式声明。** `'exclude-middleware' => [AdminAuth::class]` 会让
  操作对匿名调用开放，面板自己的 `login` 就是这样开放的。只对必须公开的内容
  这样做。
- **演示模式。** `admin.demo.blocked` 中的模式会以 `controller.action`
  （`reports.export`）的形式匹配插件的操作，与其他操作一样。
- **当前用户。** 从面板的 guard 读取，这样代码在任何面板中都能工作：
  `Auth::guard(Panels::currentGuard())->user()`。

控制器继承 `Dskripchenko\LaravelApi\Controllers\ApiController`，并像面板的控制器
那样通过 `$this->success([...])` 响应。

## 3. 描述操作

插件的操作出现在面板的参考文档（`/api/doc`）中，并由 `php artisan api:lint`
检查。描述来自文档块：

```php
/**
 * The totals for a period.
 *
 * @input string ?$from
 * @input string ?$to
 *
 * @output integer $orders
 * @output string $period
 *
 * @security AdminSession
 */
public function summary(Request $request): JsonResponse
```

- `@security` 写 `AdminSession`（浏览器的 cookie）或 `AdminBearer`（个人令牌）。
  两种方案都由面板定义。
- `@output` 字段描述 `200` 响应的数据。操作一旦带有任何 `@response` 行，这些行
  就是全部响应列表，`@output` 不再生成 `200`，所以要在其中写出 `200`。
- `@response` 可以指向面板自己的模板（`SuccessResponse`、
  `ValidationErrorResponse`、`ForbiddenErrorResponse`，以及 `AdminApiCommonSchemas`
  中的其余模板）。插件暂时不能添加自己的模板：自己的数据请用 `@output` 字段。

## 4. 测试

laravel-api 把准备好的方法放在静态缓存中。在应用启动之后才注册插件的测试，
需要重置它：

```php
$registry = app(PluginRegistry::class);
$registry->clear();
$registry->add(ReportsPlugin::class);
$registry->registerAll();
AdminApi::clearCache();

$this->getJson('/api/admin/reports/summary')->assertOk();
```

请在 `afterEach` 中再重置一次，避免下一个测试继承该插件。

## 5. 留在 API 之外的部分

操作在 `/api/admin/{key}/{action}` 回应 JSON 信封，并处于面板的会话中。有三类路由不适合这种方式，包用自己的路由来提供：

- **路径中带值的路由**，例如 `/boards/{id}/snapshot`。API 没有路径参数：改为在请求体中给出该值。`Layout::board()->params(['board' => 42])` 为白板客户端做的正是这件事。
- **被缓存的公开文件**，不应接触任何会话，例如吉祥物的资源包（`/api/admin/mascot/pack/{id}/{hash}`）。
- **浏览器重定向或来自外部的调用**：通过身份提供方登录、Webhook。

这类路由连同原因一起列在提供它的包的文档中。包添加到面板的其他一切都通过 `apiControllers()`，以便出现在参考文档和 `api:lint` 中。
