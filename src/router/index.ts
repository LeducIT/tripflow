import { shallowRef } from 'vue'
import {
  createRouter,
  createWebHistory,
  isNavigationFailure,
  NavigationFailureType,
  type RouteLocationNormalized
} from 'vue-router'
import { loadUser } from '../stores/auth'
import supabase from '../supabase'

const routes = [
  {
    path: '/',
    redirect: '/trips'
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/LoginView.vue')
  },
  {
    path: '/trips',
    name: 'Trips',
    component: () => import('../views/TripsView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/trip/:id',
    name: 'TripDetail',
    component: () => import('../views/TripDetailView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('../views/SettingsView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/trips'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

/** The page that could not be opened, until another one opens. App.vue offers to try again. */
export const failedPage = shallowRef<RouteLocationNormalized | null>(null)

let latest: RouteLocationNormalized | undefined

/** False once anything else was asked for, even if that is still loading */
export const isLatest = (page: RouteLocationNormalized) => page === latest

// Supabase has read these by now. Left in the URL, they would be read again on a reload, and an
// expired token or an old error signs the user out.
const CALLBACK_QUERY = ['code', 'error', 'error_code', 'error_description']
const CALLBACK_HASH = /[#&](access_token|error|error_code|error_description)=/

function withoutCallback({ path, query, hash }: RouteLocationNormalized) {
  const isHash = CALLBACK_HASH.test(hash)
  if (!isHash && !CALLBACK_QUERY.some((key) => key in query)) return null

  return {
    path,
    query: Object.fromEntries(Object.entries(query).filter(([key]) => !CALLBACK_QUERY.includes(key))),
    hash: isHash ? '' : hash,
    replace: true
  }
}

// Redirects replace the history entry, so that Back does not return to a page that redirects again
router.beforeEach(async (to) => {
  latest = to
  const user = await loadUser()

  if (to.meta.requiresAuth && !user) return { name: 'Login', replace: true }
  if (to.name === 'Login' && user) return { name: 'Trips', replace: true }
  return withoutCallback(to) ?? true
})

router.onError((_error, to) => {
  if (isLatest(to)) failedPage.value = to
})
router.afterEach((to, _from, failure) => {
  // Asking for the page that is already open means staying there
  if (failure && !isNavigationFailure(failure, NavigationFailureType.duplicated)) return
  latest = to
  failedPage.value = null
})

supabase.auth.onAuthStateChange((event, session) => {
  const { name, matched } = router.currentRoute.value
  let target
  if (event === 'SIGNED_OUT') target = { name: 'Login' }
  else if (session && name === 'Login') target = { name: 'Trips' }
  // The session arrived after the first page had given up waiting for it
  else if (session && !matched.length && failedPage.value) target = failedPage.value.fullPath

  // A failure is reported through `failedPage`
  if (target) router.replace(target).catch(() => {})
})

export default router
