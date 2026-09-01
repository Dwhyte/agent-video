<script setup lang="ts">
import { completeAuthAndRedirect } from '~/composables/usePostAuthNavigation'

definePageMeta({
  layout: 'default',
})

const supabase = useSupabaseClient()
const user = useSupabaseUser()
const callbackError = ref<string | null>(null)
const isPending = ref(true)

onMounted(async () => {
  const { error } = await supabase.auth.getSession()
  if (error) {
    callbackError.value = error.message
    isPending.value = false
  }
})

watch(
  user,
  async (currentUser) => {
    if (!currentUser) {
      return
    }

    try {
      await completeAuthAndRedirect()
    } catch (error) {
      callbackError.value = error instanceof Error
        ? error.message
        : 'Unable to complete sign-in.'
    } finally {
      isPending.value = false
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
    <v-progress-circular
      v-if="isPending"
      indeterminate
      color="primary"
      size="40"
    />
    <template v-else-if="callbackError">
      <h1 class="font-display text-2xl font-extrabold text-foreground">
        Sign-in failed
      </h1>
      <p class="mt-3 max-w-md text-sm text-muted-foreground">
        {{ callbackError }}
      </p>
      <v-btn
        class="mt-6"
        color="primary"
        rounded="lg"
        to="/login"
      >
        Back to sign in
      </v-btn>
    </template>
  </div>
</template>
