/**
 * The entry CSS: the tokens and themes of the @dskripchenko/ui kit plus the
 * admin shell's classes. A host imports it as
 * `import '@dskripchenko/laravel-admin/style.css'`.
 */
import './styles/admin.css'

/**
 * The entry point of the @dskripchenko/laravel-admin SPA bundle.
 *
 * The minimal mount in a host:
 *
 *     import { createAdminApp } from '@dskripchenko/laravel-admin'
 *     import '@dskripchenko/laravel-admin/style.css'
 *
 *     const { app } = createAdminApp(window.__ADMIN_BOOTSTRAP__)
 *     app.mount('#admin-app')
 *
 * The lower-level exports, for extensions and partners:
 *   - createAdminClient() / AdminClient — the axios wrapper of the admin API.
 *   - loadBootstrap() / readInlineBootstrap() / readCsrfFromMeta().
 *   - createAdminRouter() — the router factory, with manifest-driven routes.
 *   - useAuthStore() / useManifestStore() / … — the Pinia stores.
 *   - registerField() / registerLayout() / registerWidget() / … — the registries.
 *   - ApiError and its subclasses: Unauthenticated, Forbidden, NotFound,
 *     Validation, Network.
 */

// The main helper for the host projects
export { createAdminApp } from './createAdminApp'
export type {
  CreateAdminAppOptions,
  CreateAdminAppPages,
  AdminAppHandle,
} from './createAdminApp'

// The default page components; a host may replace or re-export them
export { default as AdminApp } from './components/AdminApp.vue'
export { default as HomePage } from './components/HomePage.vue'
export { default as ForbiddenPage } from './components/ForbiddenPage.vue'
export { default as NotFoundPage } from './components/NotFoundPage.vue'
export { default as SettingsPage } from './components/SettingsPage.vue'
export { default as UnknownScreenPage } from './components/UnknownScreenPage.vue'
export { default as ScreenPage } from './components/ScreenPage.vue'
// The one look of an empty list, a failed load and a closed section (1.74).
export { default as AdminState } from './components/states/AdminState.vue'
export { default as AuditValueDiff } from './components/resource/AuditValueDiff.vue'
export { useLinkDrawerStore, type LinkDrawerOptions } from './stores/linkDrawer'
export { useLeaveGuard, changedFields, type ChangedField } from './composables/useUnsavedChanges'

export { createAdminClient } from './api/client'
export type { AdminClient, ClientOptions } from './api/client'

export { loadBootstrap, readInlineBootstrap, readCsrfFromMeta } from './api/bootstrap'
export { useBrand, BRAND_KEY } from './composables/useBrand'
export { testIdOf, testIdPart } from './composables/testId'
export {
  useActionRunner,
  openInDrawer,
  actionErrorMessage,
  normalizeAction,
  normalizeActions,
  type ActionRunner,
  type ActionExecutor,
  type AdminAction,
  type ActionConfirm,
  type ActionRunOptions,
} from './composables/useActionRunner'
export { default as AdminActionButton } from './components/actions/AdminActionButton.vue'
export { default as AdminActionDialogs } from './components/actions/AdminActionDialogs.vue'
export { useConfirm, confirmDialog } from './composables/useConfirm'
export type { ConfirmOptions } from './composables/useConfirm'
export { default as AdminConfirmDialog } from './components/shell/AdminConfirmDialog.vue'
export { revealOnce, closeReveal, actionReveal } from './composables/useReveal'
export type { RevealOptions } from './composables/useReveal'
export { default as AdminRevealDialog } from './components/shell/AdminRevealDialog.vue'
export { loadPreviewRoles, startRolePreview, stopRolePreview } from './composables/useRolePreview'
export type { PreviewRole } from './composables/useRolePreview'
export { default as AdminActionMenuItems } from './components/actions/AdminActionMenuItems.vue'

export {
  isSuccess,
  isError,
} from './api/envelope'
export type {
  ApiEnvelope,
  SuccessEnvelope,
  ErrorEnvelope,
} from './api/envelope'

export {
  ApiError,
  UnauthenticatedError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  NetworkError,
  toApiError,
  apiErrorMessage,
  errorTrace,
  forbiddenPermission,
} from './api/errors'

export type {
  AdminBootstrap,
  AdminUser,
  AdminBrand,
  AdminBootstrapConfig,
  AdminLauncher,
  AdminLauncherApp,
} from './types/bootstrap'

// Pinia stores
export {
  setAdminClient,
  getAdminClient,
  hasAdminClient,
  clearAdminClient,
  useAuthStore,
  useManifestStore,
  useThemeStore,
  useLocaleStore,
  useNotificationsStore,
  useLauncherStore,
} from './stores'
export type {
  LoginPayload,
  PendingChallenge,
  AdminManifest,
  ManifestResourceMeta,
  ManifestScreenMeta,
  ManifestSettingsMeta,
  NotificationItem,
  NotificationFilter,
} from './stores'

// Router
export {
  createAdminRouter,
  buildRoutesFromManifest,
  createAuthGuard,
  createTitleGuard,
} from './router'
export type {
  AdminRouter,
  AdminRouterOptions,
  RouteComponentResolver,
  AdminRouteComponent,
  RouteMeta,
  AuthGuardOptions,
  TitleGuardOptions,
} from './router'

// Frontend plugins: the event bus and the plugin contract (ProvidesFrontend on the PHP side)
export { adminEvents } from './plugins/events'
export type {
  AdminEventMap,
  AdminEventName,
  AdminEventHandler,
  AdminEvents,
  PageKind,
  RequestErrorKind,
  RequestTiming,
  FieldKind,
  NotificationLevel,
  StatusLevel,
  ImportState,
} from './plugins/events'
export { ADMIN_FRONTEND_API } from './plugins/frontend'
export type { AdminFrontendPlugin, AdminPluginContext } from './plugins/frontend'

// Menu store
export { useMenuStore } from './stores/menu'
export type { MenuItem, MenuGroup } from './stores/menu'

// i18n. Exported because a host cannot translate its own components without
// it — and until now it could not: the store lived here but never reached the
// public entry, so every string in a host component stayed in the language it
// was typed in, however carefully the host filled `lang/{locale}.json`.
//
// The dictionary itself has always been delivered: BootstrapBuilder merges the
// host's JSON translations into the bootstrap bag. Only the reader was missing.
//
//   import { trSafe as tr } from '@dskripchenko/laravel-admin'
//   tr('The key is required')   // key = the source string, as on the server
export { trSafe, useI18nStore, tRaw } from './stores/i18n'

// Fenced-block renderers of the panel's markdown (```mermaid → diagram), for
// hosts that add their own: app.provide(markdownBlockRenderersKey, { ...builtinMarkdownRenderers, … }).
export {
  builtinMarkdownRenderers,
  mermaidRenderer,
  flowRenderer,
  videoRenderer,
  audioRenderer,
} from './components/markdown/blockRenderers'
// Media values (a URL, a storage path through a disk, an uploaded file) as the kit's player props.
export {
  resolveMediaUrl,
  mediaKind,
  toVideoSources,
  toVideoConfig,
  toAudioTracks,
} from './components/media/mediaSource'
export type { MediaDisk, MediaKind, VideoConfig } from './components/media/mediaSource'

// Shell components
export {
  AdminShell,
  AdminTopBar,
  AdminSidebar,
  GlobalSearch,
  ThemeToggle,
  LocaleSwitcher,
  NotificationBell,
  LauncherButton,
  LauncherDrawer,
  AdminDrawerShell,
  UserMenu,
} from './components/shell'
// Icons by name: a host project adds its own next to the built-in Lucide set.
export { registerIcon, resolveIcon, iconNames } from './components/shell/iconRegistry'

// Auth pages (login + 2FA)
export { LoginPage, LoginForm, TwoFactorForm } from './components/auth'

// Resource pages (index/form/view)
export { ResourceIndexPage, ResourceFormPage, ResourceViewPage } from './components/resource'

// Notifications drawer
export { NotificationsDrawer, NotificationsPage } from './components/notifications'

// Profile page
export { ProfilePage } from './components/profile'

// Import wizard
export { ImportWizardPage } from './components/import'

// Field gallery / docs page
export { FieldGalleryPage } from './components/gallery'

// Dashboard
export {
  DashboardPage,
  WidgetRenderer,
  StatWidget,
  BarChartWidget,
  DonutChartWidget,
  RecentTableWidget,
  HeatmapWidget,
  GaugeWidget,
  MarkdownWidget,
  UnknownWidget,
  registerWidget,
  registerWidgets,
  getWidget,
  hasWidget,
  listWidgets,
  clearWidgetRegistry,
  registerBuiltinWidgets,
  describeWidget,
  getWidgetDescription,
  hasWidgetDescription,
  listAddableWidgets,
  buildWidgetConfig,
  initialValues as widgetConfigInitialValues,
  resourcesWithView,
  builtinWidgetDescriptions,
  DiagramWidget,
  BpmnWidget,
  BoardWidget,
  KanbanWidget,
  CalendarWidget,
  WidgetFrame,
  WidgetConfigDialog,
  WidgetConfigForm,
} from './components/dashboard'
export type {
  WidgetNode,
  WidgetTypeDescription,
  WidgetConfigField,
  WidgetConfigOption,
  WidgetConfigValues,
  WidgetConfigContext,
  WidgetBuildContext,
  WidgetText,
} from './components/dashboard'

// Resource stores
export {
  useResourceIndexStore,
  resourceIndexStoreFor,
  provideResourceIndexStore,
  injectResourceIndexStore,
} from './stores/resourceIndex'
export type { IndexMeta, IndexParams, ResourceIndexStore } from './stores/resourceIndex'
export { useResourceFormStore } from './stores/resourceForm'
export type { FormMode } from './stores/resourceForm'

// Infolist (read-only display)
export {
  InfolistRenderer,
  TextEntry,
  BadgeEntry,
  IconEntry,
  KeyValueEntry,
  UnknownEntry,
  registerInfolistEntry,
  registerInfolistEntries,
  getInfolistEntry,
  hasInfolistEntry,
  listInfolistEntries,
  clearInfolistRegistry,
  registerBuiltinInfolistEntries,
  provideRecord,
  useRecord,
  tryUseRecord,
} from './components/infolist'
export type { InfolistNode } from './components/infolist'

// The Wysiwyg field's engines (->driver('quill' | 'tinymce' | …)): a host with
// its own build registers the ones it has installed, e.g.
//   registerWysiwygDriver('quill', () => import('@dskripchenko/laravel-admin/quill').then(m => m.QuillDriver))
export { registerWysiwygDriver, hasWysiwygDriver } from './components/fields/wysiwyg/drivers'
export type { WysiwygDriverLoader } from './components/fields/wysiwyg/drivers'

// JSON-driven rendering: registry, renderers, builtin fields/layouts, form-state
export {
  FieldRenderer,
  LayoutRenderer,
  registerField,
  registerLayout,
  getField,
  getLayout,
  hasField,
  hasLayout,
  listFields,
  listLayouts,
  clearRegistry,
  registerComponents,
  registerBuiltinComponents,
  provideFormState,
  useFormState,
  tryUseFormState,
  TextField,
  SlugField,
  slugify,
  TextAreaField,
  NumberField,
  SelectField,
  ComboboxField,
  CheckboxField,
  SwitchField,
  DateField,
  UnknownField,
  FlowField,
  BpmnField,
  DmnField,
  KanbanField,
  CalendarField,
  MarkdownEditorField,
  SheetField,
  RowsLayout,
  ColumnsLayout,
  SectionLayout,
  TabsLayout,
  AccordionLayout,
  WizardLayout,
  ModalLayout,
  DrawerLayout,
  ViewLayout,
  WrapperLayout,
  InfolistLayout,
  AuditTrailLayout,
  MarkdownLayout,
  CodeLayout,
  ListenerLayout,
  FlowLayout,
  VideoLayout,
  AudioLayout,
  DiagramLayout,
  BpmnLayout,
  BoardLayout,
  DmnLayout,
  DrawioLayout,
  AsyncApiLayout,
  KanbanLayout,
  CalendarLayout,
  createScreenContext,
  provideScreenContext,
  useScreenContext,
  provideListenerEndpoint,
  useListenerEndpoint,
} from './components/render'
export type {
  FieldNode,
  LayoutNode,
  ComponentBundle,
  FormStateContext,
  ScreenContext,
  ScreenContextOptions,
  ScreenActionLike,
  ScreenMethodCaller,
  ListenerEndpoint,
} from './components/render'

// The collaborative board's transport and the realtime client a host registers.
export { setBoardRealtime } from './components/documents/loaders'
export type { RealtimeModule, RealtimeClientLike, RealtimeChannelLike } from './components/documents/loaders'
export { createAdminBoardProvider } from './components/board/adminBoardProvider'
export type { AdminBoardProviderOptions } from './components/board/adminBoardProvider'
