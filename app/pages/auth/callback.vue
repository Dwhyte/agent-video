<script setup lang="ts">
import { completeAuthAndRedirect } from "~/composables/usePostAuthNavigation";

definePageMeta({
  layout: "default",
});

const supabase = useSupabaseClient();
const user = useSupabaseUser();
const callbackError = ref<string | null>(null);
const isPending = ref(true);

onMounted(async () => {
  const { error } = await supabase.auth.getSession();
  if (error) {
    callbackError.value = error.message;
    isPending.value = false;
  }
});

watch(
  user,
  async (currentUser) => {
    if (!currentUser) {
      return;
    }

    try {
      await completeAuthAndRedirect();
    } catch (error) {
      callbackError.value =
        error instanceof Error ? error.message : "Unable to complete sign-in.";
    } finally {
      isPending.value = false;
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="flex min-h-svh flex-col items-center justify-center px-6 text-center">
    <UIcon
      v-if="isPending"
      name="i-tabler-loader-2"
      class="size-10 animate-spin text-[var(--ui-text-muted)]"
    />
    <template v-else-if="callbackError">
      <h1 class="text-2xl font-semibold text-[var(--ui-text-highlighted)]">
        Sign-in failed
      </h1>
      <p class="mt-3 max-w-md text-sm text-[var(--ui-text-muted)]">
        {{ callbackError }}
      </p>
      <UButton
        class="mt-6"
        color="neutral"
        to="/login"
      >
        Back to sign in
      </UButton>
    </template>
  </div>
</template>
