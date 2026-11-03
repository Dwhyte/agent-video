<script setup lang="ts">
import { useSaveOnboardingName } from '~/features/onboarding/mutations';
definePageMeta({
    layout: false,
    middleware: ['auth'], pageTransition: { name: 'onboarding-view', mode: 'out-in', duration: { enter: 220, leave: 120 } } });
const user = useAuthUser();
const name = ref(user.value?.name === 'User' ? '' : (user.value?.name ?? ''));
const errorMessage = ref('');
const { mutateAsync: saveName, isLoading } = useSaveOnboardingName();
async function continueToAgents(): Promise<void> {
    errorMessage.value = '';
    try {
        await saveName(name.value.trim());
        await navigateTo('/onboarding/agents');
    } catch (error) {
        errorMessage.value = error instanceof Error ? error.message : 'Could not save your name. Please try again.';
    }
}
</script>

<template>
    <OnboardingFrame show-sign-out>
        <template #header>
            <div class="flex flex-1 justify-start gap-1.5" aria-label="Onboarding step 1 of 2">
                <span class="h-1 w-[22px] rounded-sm bg-[#fafafa]" /><span class="h-1 w-[22px] rounded-sm bg-[#333333]" />
            </div>
        </template>
        <div class="mb-6 hidden gap-1.5 min-[960px]:flex" aria-label="Onboarding step 1 of 2">
            <span class="h-1 w-[22px] rounded-sm bg-[#fafafa]" /><span class="h-1 w-[22px] rounded-sm bg-[#333333]" />
        </div>
        <div class="flex flex-col gap-3 pb-10 pt-9 min-[960px]:pt-0">
            <h1 class="text-[28px] font-semibold leading-tight tracking-[-0.02em] min-[960px]:text-[30px]">What should we call you?</h1>
            <p class="text-[15px] text-[#a3a3a3]">This is how you’ll show up on shared projects and notes.</p>
        </div>
        <form id="onboarding-name" @submit.prevent="continueToAgents">
            <label for="display-name" class="mb-3 block text-[14px] font-medium text-[#a3a3a3]">Your name</label>
            <UInput
                id="display-name"
                v-model="name"
                name="name"
                autocomplete="name"
                required
                :maxlength="255"
                class="w-full"
                :ui="{
                    base: 'h-[52px] rounded-control bg-[#111111] px-3.5 text-base text-[#fafafa] ring-1 ring-[#333333] focus-visible:ring-primary',
                }"
            />
            <p v-if="user?.hasGoogleAccount && user?.name.trim()" class="mt-2 text-[12px] text-[#737373]">
                From your Google account. Change it if you like.
            </p>
            <p v-if="errorMessage" role="alert" class="text-error mt-3 text-sm">{{ errorMessage }}</p>
        </form>
        <template #footer>
            <UButton variant="solid"
                type="submit"
                form="onboarding-name"
                label="Continue"
                color="primary"
                :loading="isLoading"
                :disabled="!name.trim() || isLoading"
                class="h-[52px] w-full justify-center rounded-control text-base font-semibold disabled:bg-[#262626] disabled:text-[#737373] min-[960px]:h-12"
            />
        </template>
    </OnboardingFrame>
</template>
