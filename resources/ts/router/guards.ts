/**
 * The router guards: authentication and permissions.
 *
 * The logic:
 *   1. When route.meta.requiresAuth is set and nobody is logged in, go to
 *      /login with ?redirect=...
 *   2. When the user has a pendingChallenge (2FA), every protected route
 *      redirects to /login, where the challenge form lives.
 *   3. A user who must enable 2FA (twoFactorRequired) and has not is kept on
 *      the profile's security section.
 *   4. When route.meta.permissions is set, hasAnyPermission() decides —
 *      hasAllPermissions() with meta.permissionMode 'all'; a miss
 *      means /forbidden (or the route named 'admin.forbidden').
 *
 * The guards use useAuthStore but never touch the client directly: everything
 * goes through the permissions, isAuthenticated and pendingChallenge state.
 * The stores must be hydrated before the router is set up.
 */

import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router'
import { trSafe } from '../stores/i18n'
import { useAuthStore } from '../stores/auth'

/** What a guard returns: true to pass through, or a redirect target. */
type GuardResult = boolean | RouteLocationRaw

/**
 * A plain three-argument function, which is what router.beforeEach accepts. We
 * do not use NavigationGuardWithThis<undefined> because it demands
 * `this: undefined`, which is awkward when calling it directly from tests.
 */
type SimpleGuard = (
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
  next?: unknown,
) => GuardResult

export interface AuthGuardOptions {
  /** The name of the login route; 'admin.login' by default. */
  loginRouteName?: string
  /** The name of the 403 page's route; 'admin.forbidden' by default. */
  forbiddenRouteName?: string
  /**
   * The name of the query parameter that carries the page to return to after
   * the login; 'redirect' by default.
   */
  redirectQueryKey?: string
  /**
   * The profile route, where a user who must enable 2FA is kept until they do;
   * 'admin.profile' by default.
   */
  profileRouteName?: string
}

/**
 * Creates the beforeEach guard. Pinia must be the active instance by the time
 * the guard runs: router.beforeEach fires on every navigation, the first one
 * included, so Pinia has to be installed already.
 */
export function createAuthGuard(opts: AuthGuardOptions = {}): SimpleGuard {
  const loginRouteName = opts.loginRouteName ?? 'admin.login'
  const forbiddenRouteName = opts.forbiddenRouteName ?? 'admin.forbidden'
  const redirectQueryKey = opts.redirectQueryKey ?? 'redirect'
  const profileRouteName = opts.profileRouteName ?? 'admin.profile'

  return (to: RouteLocationNormalized) => {
    // The login route is always reachable.
    if (to.name === loginRouteName) {
      return true
    }

    const auth = useAuthStore()
    const requiresAuth = to.meta?.requiresAuth === true

    if (requiresAuth && !auth.isAuthenticated) {
      return {
        name: loginRouteName,
        query: { [redirectQueryKey]: to.fullPath },
      }
    }

    // Logged in but in the middle of 2FA: nowhere to go but the login.
    if (auth.isChallengePending) {
      return {
        name: loginRouteName,
        query: { [redirectQueryKey]: to.fullPath },
      }
    }

    // admin.auth.two_factor.enforce_for: the profile, where 2FA is set up, is
    // the only page open until it is on.
    if (requiresAuth && auth.needsTwoFactorSetup && to.name !== profileRouteName) {
      return { name: profileRouteName, query: { section: 'security' } }
    }

    // The permission check: one match is enough, unless the route asks for
    // every key (meta.permissionMode 'all' — a screen's or dashboard's rule).
    const permissionsMeta = to.meta?.permissions
    if (Array.isArray(permissionsMeta) && permissionsMeta.length > 0) {
      const allowed = to.meta?.permissionMode === 'all'
        ? auth.hasAllPermissions(permissionsMeta as string[])
        : auth.hasAnyPermission(permissionsMeta as string[])
      if (!allowed) {
        // The 403 page names the section and the key it lacks (1.74).
        const keys = permissionsMeta as string[]
        const missing = to.meta?.permissionMode === 'all'
          ? keys.filter((k) => !auth.hasPermission(k))
          : keys
        const query: Record<string, string> = { permission: missing.join(' | ') }
        if (typeof to.meta?.title === 'string' && to.meta.title !== '') query.section = to.meta.title
        return { name: forbiddenRouteName, query }
      }
    }

    return true
  }
}

export interface TitleGuardOptions {
  /** The title template: {title} is meta.title, {brand} is the brand's name. */
  template?: string
  /** The brand's name. */
  brand?: string
  /** The title to use when meta carries none. */
  fallback?: string
  /**
   * Returns true for a location whose title must not be shown yet: the tab
   * keeps the title it has. createAdminRouter uses it for the catch-all match
   * that precedes the manifest, which is a boot artefact and not a page.
   */
  hold?: (to: RouteLocationNormalized) => boolean
}

/**
 * Creates the afterEach hook that updates document.title.
 *
 * The default template is '{title} · {brand}' when both are there, and
 * whichever one is present otherwise.
 */
export function createTitleGuard(
  opts: TitleGuardOptions = {},
): (to: RouteLocationNormalized, from?: RouteLocationNormalized, failure?: unknown) => void {
  const template = opts.template
  const brand = opts.brand ?? ''
  const fallback = opts.fallback ?? ''

  return (to) => {
    if (typeof document === 'undefined') return
    if (opts.hold?.(to) === true) return
    // meta.title goes into document.title — the single place where the titles
    // of all the system routes are translated.
    const base = trSafe((to.meta?.title as string | undefined) ?? fallback)
    // "Orders: Creating" — the action is a phrase of its own, so that a
    // translation never has to cover a glued-together string.
    const action = to.meta?.titleAction as string | undefined
    const t = action && base ? `${base}: ${trSafe(action)}` : base
    let title: string
    if (template) {
      title = template.replace('{title}', t).replace('{brand}', brand)
    } else if (t && brand) {
      title = `${t} · ${brand}`
    } else {
      title = t || brand
    }
    document.title = title
  }
}
