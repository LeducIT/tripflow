<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import AppIcon from '../AppIcon.vue'
import BrandMark from './BrandMark.vue'
import ThemeToggle from './ThemeToggle.vue'
import LanguageToggle from './LanguageToggle.vue'
import { useAuth } from '../../stores/auth'

const { t } = useI18n()
const route = useRoute()
const { signOut, user } = useAuth()

const isSigningOut = ref(false)
const isMenuOpen = ref(false)
const menu = ref<HTMLElement | null>(null)
const menuButton = ref<HTMLButtonElement | null>(null)

const isSubPage = computed(() => route.name === 'TripDetail' || route.name === 'Settings')

const displayName = computed<string>(
  () =>
    user.value?.user_metadata?.full_name || user.value?.user_metadata?.name || user.value?.email?.split('@')[0] || ''
)
const initial = computed(() => [...displayName.value][0]?.toUpperCase() ?? '')

const pictureFailed = ref(false)
const picture = computed<string | undefined>(() =>
  pictureFailed.value ? undefined : user.value?.user_metadata?.avatar_url
)
watch(user, () => {
  pictureFailed.value = false
})

const closeOnOutsideClick = (event: MouseEvent) => {
  if (!menu.value?.contains(event.target as Node)) isMenuOpen.value = false
}
const closeOnEscape = () => {
  if (!isMenuOpen.value) return
  isMenuOpen.value = false
  menuButton.value?.focus()
}
onMounted(() => document.addEventListener('click', closeOnOutsideClick))
onBeforeUnmount(() => document.removeEventListener('click', closeOnOutsideClick))

const handleSignOut = async () => {
  if (isSigningOut.value) return

  isSigningOut.value = true
  try {
    await signOut()
  } finally {
    isSigningOut.value = false
    isMenuOpen.value = false
  }
}
</script>

<template>
  <header class="header">
    <div class="flex items-center justify-between h-full shell">
      <RouterLink v-if="isSubPage" to="/trips" class="-ml-2 btn btn-quiet back">
        <AppIcon name="back" />
        {{ t('trips.myTrips') }}
      </RouterLink>
      <BrandMark v-else />

      <div class="flex items-center gap-1">
        <LanguageToggle />
        <ThemeToggle />

        <div v-if="user" ref="menu" class="relative ml-1" @keydown.esc="closeOnEscape">
          <button ref="menuButton" type="button" class="-mr-1 icon-btn" :aria-label="t('common.menu')"
            :aria-expanded="isMenuOpen" aria-controls="account-menu" @click="isMenuOpen = !isMenuOpen">
            <img v-if="picture" :src="picture" alt="" width="36" height="36" class="avatar"
              referrerpolicy="no-referrer" @error="pictureFailed = true" />
            <span v-else class="avatar" aria-hidden="true">{{ initial }}</span>
          </button>

          <Transition name="menu">
            <div v-if="isMenuOpen" id="account-menu" class="menu panel">
              <div class="px-3 pt-2 pb-3 mb-1.5 border-b border-line">
                <p class="font-semibold truncate">{{ displayName }}</p>
                <p class="text-[0.9375rem] truncate text-muted">{{ user.email }}</p>
              </div>
              <RouterLink to="/settings" class="menu-item" @click="isMenuOpen = false">
                <AppIcon name="settings" />
                {{ t('settings.title') }}
              </RouterLink>
              <button type="button" class="menu-item" :disabled="isSigningOut" @click="handleSignOut">
                <AppIcon name="signOut" />
                {{ t('auth.signOut') }}
              </button>
            </div>
          </Transition>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.header {
  position: sticky;
  z-index: 30;
  top: 0;
  height: calc(var(--header-height) + env(safe-area-inset-top));
  padding-top: env(safe-area-inset-top);
  background: var(--page);
  border-bottom: 1px solid var(--line);
}

/* The header is always in view but sits inside the page's scroll padding. Cancel that for its own
   controls, otherwise focusing one scrolls the page to the top. */
.header :is(a, button) {
  scroll-margin-block: calc(-1 * var(--scroll-clear-top)) var(--scroll-clear-top);
}

.back {
  min-height: 44px;
  padding-inline: 4px 12px;
}

.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  object-fit: cover;
  background: var(--ink);
  border-radius: 50%;
  color: var(--page);
  font-weight: 600;
}

.menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  width: 250px;
  padding: 6px;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.12);
  transform-origin: top right;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 48px;
  padding-inline: 12px;
  border-radius: var(--radius-control);
  font-weight: 500;
}

.menu-item:active {
  background: var(--press);
}

@media (hover: hover) and (pointer: fine) {
  .menu-item:hover {
    background: var(--hover);
  }
}

.menu-enter-active {
  transition: opacity 160ms var(--ease-out), transform 160ms var(--ease-out);
}

.menu-leave-active {
  transition: opacity 100ms ease;
}

.menu-enter-from {
  opacity: 0;
  transform: scale(0.96);
}

.menu-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .menu-enter-from {
    transform: none;
  }
}
</style>
