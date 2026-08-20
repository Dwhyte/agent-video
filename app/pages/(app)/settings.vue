<script setup lang="ts">
import AppActionButton from '~/components/AppActionButton.vue'
import { useLogout } from '~/features/auth/mutations'
import { useMe } from '~/features/auth/queries'

definePageMeta({
  layout: 'app',
  middleware: ['auth'],
})

const { data: user } = useMe()
const { mutateAsync: logout, isPending: isLoggingOut } = useLogout()

async function handleLogout(): Promise<void> {
  await logout()
}
</script>

<template>
  <div class="app-page-shell max-w-lg">
    <h1 class="app-page-title">
      Settings
    </h1>
    <p class="app-page-lead">
      Your account details
    </p>

    <v-card class="mt-6 rounded-2xl" variant="outlined">
      <v-card-text class="space-y-4 pt-6">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Name
          </p>
          <p class="mt-1 text-[15px] font-medium text-foreground">
            {{ user?.name ?? '—' }}
          </p>
        </div>
        <div>
          <p class="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Email
          </p>
          <p class="mt-1 text-[15px] font-medium text-foreground">
            {{ user?.email ?? '—' }}
          </p>
        </div>
      </v-card-text>
    </v-card>

    <AppActionButton
      class="mt-6"
      :loading="isLoggingOut"
      @click="handleLogout"
    >
      Sign out
    </AppActionButton>
  </div>
</template>
