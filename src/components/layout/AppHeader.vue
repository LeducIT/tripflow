<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import ThemeToggle from './ThemeToggle.vue'
import LanguageToggle from './LanguageToggle.vue'
import { useAuth } from '../../stores/auth'
import { useTrip } from '../../stores/trip'
import { useTheme } from '../../stores/theme'
import { useLanguage } from '../../stores/language'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuth()
const { signOut, user } = auth
const { trip, updateTrip, saveStatus, fetchTrip, clearTrip, shouldReloadTrip } = useTrip()
const { theme, toggleTheme } = useTheme()
const { locale, toggleLanguage } = useLanguage()
const isSigningOut = ref(false)
const isProfileOpen = ref(false)

// Track loading state of trip data
const isTripLoading = ref(false)
const shouldShowTrip = ref(false)

// Current language helper
const currentLocale = computed(() => locale.value)

// Trip title editing state (for trip detail view)
const isEditing = ref(false)
const editableTitle = ref('')

// Current route name and page title
const currentRouteName = computed(() => route.name)
const tripId = computed(() => route.params.id as string)
const isOnTripDetailPage = computed(() => currentRouteName.value === 'TripDetail')
const isOnSettingsPage = computed(() => currentRouteName.value === 'Settings')

// Determine the page title based on the current route
const pageTitle = computed(() => {
  if (currentRouteName.value === 'Trips') {
    return t('trips.myTrips')
  } else if (currentRouteName.value === 'Settings') {
    return t('settings.title')
  } else {
    return t('common.appName')
  }
})

// Status display for trip title editing
const saveStatusText = computed(() => {
  switch (saveStatus.value) {
    case 'saving': return t('notifications.saving')
    case 'saved': return t('notifications.saved')
    case 'error': return t('notifications.saveError')
    default: return ''
  }
})

const saveStatusClass = computed(() => {
  switch (saveStatus.value) {
    case 'saving': return 'text-info'
    case 'saved': return 'text-success'
    case 'error': return 'text-error'
    default: return ''
  }
})

// Get user profile data
const userProfilePicture = computed(() => {
  // Try to get avatar URL from user metadata or user.user_metadata
  if (user.value?.user_metadata?.avatar_url) {
    return user.value.user_metadata.avatar_url;
  }
  
  // Fallback to Gravatar-style avatar using email
  if (user.value?.email) {
    const emailHash = user.value.email.trim().toLowerCase();
    return `https://www.gravatar.com/avatar/${emailHash}?d=mp`;
  }
  
  // Default avatar if no email or avatar URL
  return 'https://ui-avatars.com/api/?name=User&background=random';
});

// User display name
const userDisplayName = computed(() => {
  return user.value?.user_metadata?.full_name || 
         user.value?.user_metadata?.name || 
         user.value?.email?.split('@')[0] || 
         'User';
});

// Toggle the profile dropdown
const toggleProfile = () => {
  isProfileOpen.value = !isProfileOpen.value;
};

// Close the profile dropdown when clicking outside
const closeProfileDropdown = (event: MouseEvent) => {
  const profileDropdown = document.getElementById('profile-dropdown');
  const profileButton = document.getElementById('profile-button');
  
  if (profileDropdown && !profileDropdown.contains(event.target as Node) && 
      profileButton && !profileButton.contains(event.target as Node)) {
    isProfileOpen.value = false;
  }
};

// Add click event listener to close dropdown when clicking outside
onMounted(() => {
  document.addEventListener('click', closeProfileDropdown);
});

// Remove event listener when component is unmounted
onBeforeUnmount(() => {
  document.removeEventListener('click', closeProfileDropdown);
});

// Handle sign out with loading state
const handleSignOut = async () => {
  if (isSigningOut.value) return

  isProfileOpen.value = false;
  isSigningOut.value = true
  try {
    await signOut()
  } finally {
    isSigningOut.value = false
  }
}

// Trip title editing
const toggleEdit = () => {
  if (isEditing.value) {
    isEditing.value = false
  } else {
    editableTitle.value = trip.value?.title || ''
    isEditing.value = true
  }
}

const saveTitle = async () => {
  if (!trip.value || !editableTitle.value.trim()) return

  // Set editing to false BEFORE updating to ensure smooth transition
  isEditing.value = false

  // Update the trip title
  updateTrip(trip.value.id, { title: editableTitle.value })
}

const handleTitleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Enter') {
    saveTitle()
  } else if (event.key === 'Escape') {
    isEditing.value = false
    editableTitle.value = trip.value?.title || ''
  }
}

// Navigation helper
const goBackToTrips = () => {
  router.push('/trips')
}

// The main view handles fetching trip, we just need to know when it's ready
watch(
  trip,
  (newTrip) => {
    console.log('[AppHeader] Trip changed:', newTrip?.title)
    // Once the trip is loaded, update our UI
    if (newTrip && isOnTripDetailPage.value) {
      console.log('[AppHeader] Setting shouldShowTrip to true')
      shouldShowTrip.value = true
      isTripLoading.value = false
    } else if (!newTrip && isOnTripDetailPage.value) {
      console.log('[AppHeader] Trip is null, should be loading')
      isTripLoading.value = true
    }
  },
  { immediate: true } // This will ensure it runs once at the start
)

// Load trip data when on trip detail page - now coordinated with the view
const loadTripIfNeeded = async () => {
  if (isOnTripDetailPage.value && tripId.value) {
    console.log('[AppHeader] Checking if trip needs to be reloaded for ID:', tripId.value)
    if (shouldReloadTrip(tripId.value)) {
      console.log('[AppHeader] Trip needs to be reloaded, showing loading state')
      // We only need to show the loading state - 
      // the actual data loading will be handled by TripDetailView
      shouldShowTrip.value = false
      isTripLoading.value = true
    } else if (trip.value) {
      console.log('[AppHeader] Trip already loaded, showing it:', trip.value.title)
      // If trip is already loaded, just show it
      shouldShowTrip.value = true
      isTripLoading.value = false
    }
  } else if (!isOnTripDetailPage.value) {
    console.log('[AppHeader] Not on trip detail page')
  }
}

// Reset editing state when route changes and update UI state
watch(
  () => route.params.id,
  async (newId, oldId) => {
    if (newId !== oldId) {
      isEditing.value = false
      await loadTripIfNeeded()
    }
  },
  { immediate: true }
)

// Initial UI setup on component mount
onMounted(async () => {
  await loadTripIfNeeded()
})
</script>

<template>
  <div class="px-4 shadow-sm navbar bg-base-200">
    <!-- Back button (on trip detail page or settings page) - Now in its own section -->
    <div v-if="isOnTripDetailPage || isOnSettingsPage" class="flex-none mr-2"> 
      <button class="btn btn-ghost btn-sm" 
              @click="goBackToTrips" 
              aria-label="Back to trips">
        <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
      </button>
    </div>

    <!-- Title area - Now separate from the back button -->
    <div class="flex-1">
      <div class="min-h-[40px] flex items-center">
        <!-- Trip detail page title with special handling -->
        <div v-if="isOnTripDetailPage" class="flex items-center">
          <!-- Edit mode for trip title -->
          <div v-if="isEditing" class="flex items-center gap-2">
            <input v-model="editableTitle" type="text" class="text-xl input input-bordered"
              @keydown="handleTitleKeydown" autofocus />
            <button @click="saveTitle" class="btn btn-sm btn-primary">
              <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24"
                stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
              </svg>
            </button>
            <button @click="toggleEdit" class="btn btn-sm btn-ghost">
              <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" fill="none" viewBox="0 0 24 24"
                stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <!-- Display mode for trip title or loading state -->
          <div v-else class="flex items-center gap-2 min-w-[150px]">
            <!-- Loading state -->
            <div v-if="isTripLoading" class="flex items-center h-8">
              <div class="mr-2 loading loading-spinner loading-sm"></div>
              <span class="sr-only">{{ t('common.loading') }}</span>
            </div>
            
            <!-- Trip title display -->
            <template v-else-if="trip">
              <h1 class="text-xl font-bold">{{ trip.title }}</h1>
              <!-- Edit button only shown when trip is loaded -->
              <button @click="toggleEdit" class="btn btn-sm btn-ghost btn-circle">
                <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24"
                  stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
              </button>
              <!-- Save status -->
              <div v-if="saveStatus" class="ml-2">
                <span :class="[saveStatusClass, 'text-sm font-medium transition-all duration-300 inline-flex items-center gap-1']">
                  <svg v-if="saveStatus === 'saving'" class="animate-spin h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg"
                    fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z">
                    </path>
                  </svg>
                  <svg v-else-if="saveStatus === 'saved'" class="h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg" fill="none"
                    viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                  </svg>
                  <span class="hidden md:inline">{{ saveStatusText }}</span>
                </span>
              </div>
            </template>

            <!-- Fallback if trip is not available but we're not loading either -->
            <h1 v-else class="text-xl font-bold">{{ t('trips.tripNotFound') }}</h1>
          </div>
        </div>
        
        <!-- Static title for other pages -->
        <h1 v-else class="text-xl font-bold">{{ pageTitle }}</h1>
      </div>
    </div>
    
    <div class="flex items-center flex-none">
      <!-- Settings group with toggles - visible only on larger screens -->
      <div class="hidden md:flex md:items-center md:gap-1">
        <!-- Language toggle -->
        <LanguageToggle />

        <!-- Theme toggle -->
        <ThemeToggle />
      </div>

      <!-- Only show profile menu when user is authenticated -->
      <template v-if="user">
        <!-- Divider - visible only on larger screens when toggles are shown -->
        <div class="hidden h-6 mx-1 md:block divider divider-horizontal"></div>

        <!-- User profile dropdown -->
        <div class="relative">
          <!-- Profile picture (no visible button styling) -->
          <div
            id="profile-button"
            @click="toggleProfile"
            class="flex items-center cursor-pointer"
          >
            <img
              :src="userProfilePicture"
              :alt="userDisplayName"
              class="object-cover w-8 h-8 rounded-full ring-1 ring-base-content/10"
            />
          </div>

          <!-- Dropdown menu -->
          <div
            id="profile-dropdown"
            v-if="isProfileOpen"
            class="absolute right-0 z-50 w-48 mt-2 rounded-md shadow-lg bg-base-100 ring-1 ring-base-content/10"
          >
            <div>
              <!-- User info -->
              <div class="px-4 py-2 border-b border-base-content/10">
                <p class="text-sm font-medium text-base-content">{{ userDisplayName }}</p>
                <p class="text-xs truncate text-base-content/70">{{ user?.email }}</p>
              </div>
              
              <!-- Mobile-only settings section -->
              <div class="border-b md:hidden border-base-content/10">
                <!-- Language toggle button -->
                <button 
                  @click="toggleLanguage"
                  class="flex items-center w-full px-4 py-3 text-sm btn btn-ghost hover:bg-base-200"
                >
                  <span class="mr-2 text-lg">
                    <span v-if="currentLocale === 'en'">🇫🇷</span>
                    <span v-else>🇬🇧</span>
                  </span>
                  {{ t('common.language') }}
                </button>
                
                <!-- Theme toggle button -->
                <button 
                  @click="toggleTheme"
                  class="flex items-center w-full px-4 py-3 text-sm btn btn-ghost hover:bg-base-200"
                >
                  <svg v-if="theme === 'light'" xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 mr-2 text-base-content/70" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                  <svg v-else  xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 mr-2 fill-current swap-on" viewBox="0 0 24 24">
                    <path
                      d="M5.64,17l-.71.71a1,1,0,0,0,0,1.41,1,1,0,0,0,1.41,0l.71-.71A1,1,0,0,0,5.64,17ZM5,12a1,1,0,0,0-1-1H3a1,1,0,0,0,0,2H4A1,1,0,0,0,5,12Zm7-7a1,1,0,0,0,1-1V3a1,1,0,0,0-2,0V4A1,1,0,0,0,12,5ZM5.64,7.05a1,1,0,0,0,.7.29,1,1,0,0,0,.71-.29,1,1,0,0,0,0-1.41l-.71-.71A1,1,0,0,0,4.93,6.34Zm12,.29a1,1,0,0,0,.7-.29l.71-.71a1,1,0,1,0-1.41-1.41L17,5.64a1,1,0,0,0,0,1.41A1,1,0,0,0,17.66,7.34ZM21,11H20a1,1,0,0,0,0,2h1a1,1,0,0,0,0-2Zm-9,8a1,1,0,0,0-1,1v1a1,1,0,0,0,2,0V20A1,1,0,0,0,12,19ZM18.36,17A1,1,0,0,0,17,18.36l.71.71a1,1,0,0,0,1.41,0,1,1,0,0,0,0-1.41ZM12,6.5A5.5,5.5,0,1,0,17.5,12,5.51,5.51,0,0,0,12,6.5Zm0,9A3.5,3.5,0,1,1,15.5,12,3.5,3.5,0,0,1,12,15.5Z" />
                  </svg>
                  {{ t('common.theme') }}
                </button>
              </div>

              <!-- Settings button -->
              <button 
                @click="router.push('/settings'); isProfileOpen = false"
                class="flex items-center w-full px-4 py-3 text-sm btn btn-ghost hover:bg-base-200"
              >
                <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 mr-2 text-base-content/70" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {{ t('settings.title') }}
              </button>
              
              <!-- Sign out option -->
              <button
                @click="handleSignOut"
                :disabled="isSigningOut"
                class="flex items-center w-full px-4 py-3 text-sm btn btn-outline btn-error hover:bg-base-200"
              >
                <span v-if="isSigningOut" class="mr-2 loading loading-spinner loading-xs"></span>
                <svg v-else xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 mr-2 text-base-content/70" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                {{ t('auth.signOut') }}
              </button>
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>