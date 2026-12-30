# dskripchenko/laravel-admin

> 🌐 [English](../../README.md) · [Русский](../ru/README.md) · [Deutsch](../de/README.md) · **中文**

受 Orchid 启发的 Laravel 管理面板构造器，配备 Vue 3 SPA 前端。

[![npm](https://img.shields.io/npm/v/@dskripchenko/laravel-admin?label=%40dskripchenko%2Flaravel-admin)](https://www.npmjs.com/package/@dskripchenko/laravel-admin)
[![Packagist](https://img.shields.io/packagist/v/dskripchenko/laravel-admin)](https://packagist.org/packages/dskripchenko/laravel-admin)
[![License](https://img.shields.io/packagist/l/dskripchenko/laravel-admin)](../../LICENSE)

**在线演示：[laravel-admin.dskripchenko.space](https://laravel-admin.dskripchenko.space)**——包含数千条记录的商店和博客、每个字段、布局和操作都附带
自身源码的展示区，以及内置于面板中的这份文档。无需注册：在登录页选择管理员、编辑或
查看者即可；数据每小时重置一次。

```php
Admin::resources([UserResource::class, ArticleResource::class]);
Admin::screen([ContactScreen::class, SystemStatusScreen::class]);
Admin::menu()->add(
    MenuNode::make('content', '内容')->icon('book')->children([
        MenuNode::resource('articles'),
        MenuNode::dashboard('analytics'),
    ]),
);
```

## 内含功能

- **CRUD 流水线** — 将 Eloquent 模型声明为 `Resource`，自动获得
  list/create/edit/view 屏幕。
- **自定义 Screen** — 通过 `Admin::screen()` 实现非 CRUD 页面（表单、
  报表、仪表板）。处理 state、layout、command-bar、验证、权限。
- **层级菜单** — 流式 API `Admin::menu()->add(MenuNode::...)`，任意深
  度，自动解析 `resource()`/`screen()`/`dashboard()`。
- **30+ 字段类型** — Input/Number/Select/Combobox/DatePicker/
  ColorPicker/FileUpload/Wysiwyg/Markdown/TranslatableInput/Repeater/
  RelationSelect/Cascader/TreeSelect/Slug/KeyValue/TagsInput/...
- **15+ 布局** — Rows/Columns/Tabs/Wizard+Step/Block/Modal/Drawer/
  Wrapper/Infolist/Dashboard/Accordion/View/...
- **表格** — 可排序列、preset、过滤器、行内编辑、汇总、保存视图、
  分组、轮询、导出（CSV/XLSX/PDF）。
- **仪表板** — 8 种小部件类型（Stats/Chart/RecentList/Markdown/
  Iframe/Table/Heatmap/Gauge），每用户布局覆盖、拖动/调整大小、轮询。
- **认证 & RBAC** — 多 guard、AdminUser、Roles、2FA TOTP、profile、
  模拟、密码重置、邮箱验证。
- **审计** — 管理员动作的只追加日志（`AuditLog` + `Loggable` trait）。
- **设置** — 单例配置屏幕。
- **通知** — 铃铛徽章 + 抽屉（Database notifications）。
- **API tokens** — Profile 中的 Sanctum 集成（可选）。
- **主题** — 浅色/深色 + 用户偏好，`@dskripchenko/ui` 设计 token。
- **i18n** — locale 解析器（6 步优先级），与
  `dskripchenko/laravel-translatable` 的 `TranslatableField` 桥接。
- **多租户** — `TenantResolver` / `TenantContext` / `TenantScoped`
  trait。策略由主机端决定；我们仅提供契约。
- **插件** — `AdminPlugin` 接口；姐妹包使用相同的 hook。
- **测试** — `AdminTestCase`、`ActsAsAdmin` 与 `InteractsWithAdminResources` trait。
- **OpenAPI 3.0** — 从 docblock 标签 `@input`/`@output` 生成。

## 安装

```bash
composer require dskripchenko/laravel-admin
php artisan admin:install
```

完成——管理后台 SPA 以预构建形式提供，无需 Node。访问 `/admin/login`。
[快速开始](getting-started.md) 介绍第一个 resource，以及为自定义
Vue 组件使用自有构建的模式。

## 文档

- [快速开始](getting-started.md)
- [将管理后台集成到现有应用](integration.md)
- [架构](architecture.md)
- 概念：[Resources](concepts/resources.md) ·
  [Screens](concepts/screens.md) ·
  [小部件与仪表板](concepts/widgets-and-dashboards.md) ·
  [菜单](concepts/menu.md) ·
  [Actions](concepts/actions.md) ·
  [权限](concepts/permissions.md) ·
  [i18n](concepts/i18n.md) ·
  [多租户](concepts/tenancy.md)
- [字段参考](fields-reference.md)
- [布局参考](layouts-reference.md)
- [API 参考](api-reference.md)
- [前端扩展](frontend-extension.md)
- [前端插件](frontend-plugins.md)
- [插件 API](plugin-api.md)
- [测试](testing.md)
- [迁移指南](migration-guide.md)
- [演示模式](demo-mode.md)
- [术语表](glossary.md)

## 技术栈

- **PHP** ^8.2
- **Laravel** 11 / 12 / 13
- **Vue** ^3.4 + TypeScript + Pinia + Vue Router
- **前端** — 预构建 SPA 约 350 KB gz JS + 35 KB gz CSS；用于自定义构建的 npm 库约 260 KB gz（Vue、Pinia 与 UI kit 为外部依赖）
- **WYSIWYG** — 默认使用 `@dskripchenko/wysiwyg`；Quill 与 TinyMCE
  适配器已包含在 npm 包中（`/quill`、`/tinymce`）

## 姐妹包

可选扩展，仅安装所需：

| 包 | 用途 |
|---|---|
| `dskripchenko/laravel-admin-starter` | 用户、角色与审计日志 resources |
| `dskripchenko/laravel-admin-media` | 媒体库（无 Spatie/medialibrary 依赖） |
| `dskripchenko/laravel-admin-health` | 健康检查（无 Spatie/laravel-health 依赖） |
| `dskripchenko/laravel-admin-pulse` | 遥测（无 laravel/pulse 依赖） |
| `dskripchenko/laravel-admin-jobs` | Failed jobs / batches 查看器 |

## 贡献

参见 [CONTRIBUTING.md](../../.github/CONTRIBUTING.md)。欢迎 PR。

## 许可证

[MIT](../../LICENSE) © Denis Skripchenko
