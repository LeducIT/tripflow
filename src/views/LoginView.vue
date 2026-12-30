<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import BrandMark from '../components/layout/BrandMark.vue'
import ThemeToggle from '../components/layout/ThemeToggle.vue'
import LanguageToggle from '../components/layout/LanguageToggle.vue'
import { useFormat } from '../composables/useFormat'
import { useAuth } from '../stores/auth'

const { t } = useI18n()
const { clock, duration } = useFormat()
const { signInWithGoogle, loading, error } = useAuth()

// A fixed example that shows what the app does
const example = [
  { time: '2025-01-01T07:35', key: 'example.getReady', minutes: 45 },
  { time: '2025-01-01T08:20', key: 'example.travel', minutes: 50 },
  { time: '2025-01-01T09:10', key: 'example.security', minutes: 75 },
  { time: '2025-01-01T10:25', key: 'tripDetail.defaultEndEvent', minutes: 0 }
]
</script>

<template>
  <div class="login shell">
    <div class="flex items-center justify-between login-bar">
      <BrandMark />
      <div class="flex gap-1 -mr-2">
        <LanguageToggle />
        <ThemeToggle />
      </div>
    </div>

    <div class="login-intro">
      <h1>{{ t('auth.headline') }}</h1>
      <p class="mt-3 text-muted max-w-[42ch]">{{ t('auth.intro') }}</p>
    </div>

    <figure class="login-example" :aria-label="t('example.label')">
      <figcaption class="mb-2 text-[0.9375rem] font-medium text-muted">{{ t('example.label') }}</figcaption>
      <div class="flex items-baseline justify-between gap-4 board example-board">
        <span class="font-medium">{{ t('tripDetail.tripStartsAt') }}</span>
        <span class="board-time !text-[1.75rem] whitespace-nowrap">{{ clock(example[0].time) }}</span>
      </div>
      <ol class="mt-3 panel timeline">
        <li v-for="(step, index) in example" :key="step.key" class="step"
          :class="{ 'is-first': index === 0, 'is-last is-end': index === example.length - 1 }">
          <div class="step-main has-time example-step">
            <span class="step-time">{{ clock(step.time) }}</span>
            <span class="step-rail" aria-hidden="true"></span>
            <span class="flex justify-between gap-3 step-text [overflow-wrap:normal]">
              {{ t(step.key) }}
              <span v-if="step.minutes" class="step-note whitespace-nowrap">{{ duration(step.minutes) }}</span>
            </span>
          </div>
        </li>
      </ol>
    </figure>

    <div class="login-action">
      <p class="mb-3 text-muted">{{ t('auth.pleaseSignIn') }}</p>
      <button type="button" class="w-full btn btn-primary sm:w-auto sm:px-7" :disabled="loading"
        @click="signInWithGoogle">
        <span class="google" aria-hidden="true">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 48 48">
            <path fill="#FFC107"
              d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z" />
            <path fill="#FF3D00"
              d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z" />
            <path fill="#4CAF50"
              d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z" />
            <path fill="#1976D2"
              d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z" />
          </svg>
        </span>
        {{ t('auth.signInWithGoogle') }}
      </button>
      <p v-if="error" class="mt-3 field-error" role="alert">{{ t('auth.signInError') }}</p>
    </div>
  </div>
</template>

<style scoped>
/* One column on phones, with sign-in at the bottom within thumb reach */
.login {
  display: grid;
  grid-template-rows: auto auto 1fr auto;
  gap: 24px;
  min-height: 100vh;
  min-height: 100dvh;
  padding-top: env(safe-area-inset-top);
  padding-bottom: calc(24px + env(safe-area-inset-bottom));
}

.login-bar {
  height: var(--header-height);
}

/* The installed app has no browser bar above the page, so nothing may scroll under the status bar.
   Keep the bar in view, like the header of the other pages. */
@media (display-mode: standalone) {
  .login-bar {
    position: sticky;
    z-index: 30;
    top: 0;
    height: calc(var(--header-height) + env(safe-area-inset-top));
    margin: calc(-1 * env(safe-area-inset-top)) calc(-1 * var(--gutter)) 0;
    padding: env(safe-area-inset-top) var(--gutter) 0;
    background: var(--page);
  }

  /* As in AppHeader.vue: focusing these does not scroll the page */
  .login-bar :deep(button) {
    scroll-margin-block: calc(-1 * var(--scroll-clear-top)) var(--scroll-clear-top);
  }
}

.login-intro {
  margin-top: 4px;
}

.example-board {
  padding-block: 14px;
}

.example-step {
  min-height: 44px;
}

.google {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  background: #fff;
  border-radius: 6px;
}

/* Pitch and sign-in on the left, example on the right */
@media (min-width: 960px) {
  .login {
    grid-template-columns: minmax(0, 1fr) 440px;
    grid-template-rows: auto 1fr auto auto 1.3fr;
    column-gap: 72px;
    row-gap: 0;
  }

  .login-bar {
    grid-column: 1 / -1;
  }

  .login-intro {
    grid-area: 3 / 1;
    margin: 0;
  }

  .login-intro h1 {
    font-size: 3.25rem;
    line-height: 1.08;
    letter-spacing: -0.02em;
  }

  .login-example {
    grid-area: 3 / 2 / 5 / 3;
    align-self: center;
  }

  .login-action {
    grid-area: 4 / 1;
    margin-top: 32px;
  }

  .example-step {
    min-height: 52px;
  }
}
</style>
