import { createRouter, createWebHistory } from 'vue-router'
import supabase from '../supabase'

// Route components will be imported later as needed

const routes = [
  {
    path: '/',
    redirect: '/login'
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/LoginView.vue'),
    meta: { requiresAuth: false }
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

// Auth guard
router.beforeEach(async (to, from, next) => {
  // Check if the route requires authentication
  const requiresAuth = to.matched.some(record => record.meta.requiresAuth)

  // Get current session directly from Supabase
  const { data: { session } } = await supabase.auth.getSession()
  const isAuthenticated = !!session

  if (requiresAuth && !isAuthenticated) {
    // Redirect to login if route requires auth and user is not authenticated
    next({ name: 'Login' })
  } else if (to.path === '/login' && isAuthenticated) {
    // Redirect to trips if user is authenticated and trying to access login page
    next({ name: 'Trips' })
  } else if (to.hash.includes('access_token=')) {
    // Supabase has read the token by now. Left in the URL, it would be read again on a reload, and
    // an expired one signs the user out.
    next({ path: to.path, query: to.query, replace: true })
  } else {
    // Continue as normal
    next()
  }
})

export default router 