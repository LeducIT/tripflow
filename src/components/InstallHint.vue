<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import AppIcon from './AppIcon.vue'
import { useInstall } from '../stores/install'

const { t } = useI18n()
const { method, install, dismiss } = useInstall()
</script>

<template>
  <aside v-if="method" class="flex items-start gap-2 py-3 pl-5 pr-2 mt-6 panel" aria-labelledby="install-title">
    <div class="flex-1 min-w-0 py-2 sm:flex sm:items-center sm:justify-between sm:gap-6">
      <div>
        <h2 id="install-title" class="text-[1.0625rem]">{{ t('install.title') }}</h2>
        <p class="mt-1 text-[0.9375rem] text-muted text-pretty">
          {{ method === 'ios' ? t('install.iosSteps') : t('install.description') }}
        </p>
        <p v-if="method === 'ios'" class="mt-1 text-[0.9375rem] text-muted text-pretty">
          {{ t('install.iosSignIn') }}
        </p>
      </div>
      <button v-if="method === 'prompt'" type="button" class="mt-3 btn btn-secondary shrink-0 sm:mt-0" @click="install">
        {{ t('install.action') }}
      </button>
    </div>
    <button type="button" class="icon-btn" :aria-label="t('install.dismiss')" :title="t('install.dismiss')"
      @click="dismiss">
      <AppIcon name="close" />
    </button>
  </aside>
</template>
