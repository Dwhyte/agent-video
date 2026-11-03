<script setup lang="ts">
import GoogleMark from '~/components/onboarding/GoogleMark.vue'
import { completeAuthAndRedirect } from "~/composables/usePostAuthNavigation";

definePageMeta({
  layout: false,
});

const supabase = useSupabaseClient();
const user = useSupabaseUser();
const isGoogle = computed(() => user.value?.app_metadata?.provider === 'google');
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
    <OnboardingFrame mode="center" :content-width="400">
        <div class="flex flex-col items-center gap-7 text-center">
            <div class="relative flex size-20 items-center justify-center min-[960px]:size-[72px]">
                <span class="absolute inset-0 rounded-full shadow-[inset_0_0_0_2px_#262626]" />
                <span class="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#fafafa] motion-reduce:animate-none" />
                <span v-if="isGoogle" class="flex size-12 items-center justify-center rounded-full bg-white min-[960px]:size-11">
                    <GoogleMark class="size-6" />
                </span>
                <span
                    v-else
                    class="flex size-12 items-center justify-center rounded-full bg-[#1a1a1a] text-[#fafafa] shadow-[inset_0_0_0_1px_#2e2e2e] min-[960px]:size-11"
                >
                    <UIcon name="i-lucide-mail" class="size-5" />
                </span>
            </div>
            <div class="flex flex-col gap-2">
                <h1 class="text-[26px] font-semibold tracking-[-0.02em] min-[960px]:text-[28px]">
                    Signing you in…
                </h1>
                <p class="text-pretty text-[15px] leading-snug text-[#a3a3a3]">
                    Confirming your account and opening Evie.
                </p>
            </div>
        </div>
        <template #footer>
            <p v-if="callbackError" role="alert" class="mb-3 text-sm text-error">{{ callbackError }}</p>
            <UButton
                to="/login"
                label="Taking too long? Back to sign in"
                color="neutral"
                variant="ghost"
                class="h-11 justify-center p-0 text-[14px] font-normal text-[#737373] hover:bg-white/5 active:bg-white/5 min-[960px]:h-auto min-[960px]:text-[13px]"
        /></template>
    </OnboardingFrame>
</template>
