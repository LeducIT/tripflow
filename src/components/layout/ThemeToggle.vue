<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import AppIcon from '../AppIcon.vue'
import { useTheme } from '../../stores/theme'

const { t } = useI18n()
const { theme, toggleTheme } = useTheme()
</script>

<template>
  <button type="button" class="icon-btn" :aria-label="theme === 'light' ? t('common.darkMode') : t('common.lightMode')"
    :title="theme === 'light' ? t('common.darkMode') : t('common.lightMode')" @click="toggleTheme">
    <AppIcon :name="theme === 'light' ? 'moon' : 'sun'" />
  </button>
</template>
