<script setup lang="ts">
import GoogleMark from '~/components/onboarding/GoogleMark.vue'
import { useSendMagicLink, useInitiateGoogleOAuth } from '~/features/auth/mutations';
definePageMeta({ layout: false, middleware: ['guest'] });
const { send: sendMagicLink, isPending: pending } = useSendMagicLink();
const { open: openGoogle, isPending: googlePending } = useInitiateGoogleOAuth();
const email = ref('');
const emailStep = ref(false);
const status = ref('');
const errorMessage = ref('');

async function signInWithGoogle(): Promise<void> {
    try { await openGoogle(); }
    catch (error) { errorMessage.value = error instanceof Error ? error.message : 'Could not sign in with Google.'; }
}

const inputClass =
    'h-[52px] min-[960px]:h-12 rounded-[14px] min-[960px]:rounded-xl bg-[#1a1a1a] px-4 text-base min-[960px]:text-[15px] text-[#fafafa] shadow-[inset_0_0_0_1px_#2e2e2e] ring-0 placeholder:text-[#737373] focus:ring-0 focus-visible:ring-0';

async function submit(): Promise<void> {
    errorMessage.value = '';
    status.value = '';

    try {
        await sendMagicLink(email.value);
        status.value = 'Check your email for a sign-in link.';
    } catch (error: unknown) {
        errorMessage.value = error instanceof Error ? error.message : 'Could not send the sign-in link.';
    }
}
</script>

<template>
    <OnboardingFrame mode="welcome" :content-width="400">
        <template #header>
            <UButton
                v-if="emailStep"
                type="button"
                icon="i-lucide-chevron-left"
                color="neutral"
                variant="ghost"
                aria-label="Back"
                class="-ml-2 size-10 rounded-full text-[#fafafa] hover:bg-white/5 active:bg-white/5"
                :ui="{ leadingIcon: 'size-[22px]' }"
                @click="emailStep = false"
            />
            <p class="text-[17px] font-semibold tracking-[-0.01em]">Evie</p>
        </template>

        <div class="flex flex-col gap-7">
            <div class="hidden size-10 items-center justify-center rounded-[11px] bg-[#fafafa] text-[20px] font-bold text-black min-[960px]:flex">
                E
            </div>

            <div class="flex flex-col gap-2.5">
                <h1 class="text-pretty text-[32px] font-semibold leading-[1.1] tracking-[-0.02em] min-[960px]:text-[36px]">
                    Leave the notes. Your agent makes the cut.
                </h1>
                <p class="text-pretty text-[15px] leading-[1.45] text-[#d4d4d4] min-[960px]:text-[#a3a3a3]">
                    Pin notes to moments in your video. Evie sends them to your AI agent, which edits, checks its own work, and hands back a new
                    version.
                </p>
            </div>

            <div v-if="emailStep" class="flex flex-col gap-2.5">
                <form class="flex flex-col gap-2.5" novalidate @submit.prevent="submit">
                    <UInput
                        v-model="email"
                        type="email"
                        name="email"
                        autocomplete="email"
                        placeholder="Email"
                        required
                        variant="none"
                        size="xl"
                        class="w-full"
                        :ui="{ base: inputClass }"
                    />
                    <p v-if="errorMessage" class="rounded-[14px] bg-[#2a1215] px-4 py-3 text-sm text-[#ff8a80]" role="alert">
                        {{ errorMessage }}
                    </p>
                    <p v-else-if="status" class="rounded-[14px] bg-[#052e16] px-4 py-3 text-sm text-[#4ade80]" role="status">
                        {{ status }}
                    </p>
                    <UButton variant="solid"
                        type="submit"
                        block
                        label="Email me a sign-in link"
                        :loading="pending"
                        class="h-[52px] justify-center rounded-[14px] bg-[#fafafa] text-base font-semibold text-[#0a0a0a] shadow-none ring-0 hover:bg-white active:bg-white min-[960px]:h-12 min-[960px]:rounded-xl min-[960px]:text-[15px]"
                        :ui="{ base: 'rounded-[14px]' }"
                    />
                </form>
            </div>

            <div v-else class="flex flex-col gap-2.5">
                <p v-if="errorMessage" class="rounded-[14px] bg-[#2a1215] px-4 py-3 text-sm text-[#ff8a80]" role="alert">
                    {{ errorMessage }}
                </p>
                <UButton
                    @click="signInWithGoogle"
                    :loading="googlePending"
                    block
                    color="neutral"
                    variant="solid"
                    label="Continue with Google"
                    class="h-[52px] justify-center rounded-[14px] bg-[#fafafa] text-base font-semibold text-[#0a0a0a] shadow-none ring-0 hover:bg-white active:bg-white min-[960px]:h-12 min-[960px]:rounded-xl min-[960px]:text-[15px]"
                    :ui="{ base: 'gap-2.5 rounded-[14px]' }"
                >
                    <template #leading>
                        <GoogleMark class="size-[18px]" />
                    </template>
                </UButton>
                <UButton
                    type="button"
                    block
                    color="neutral"
                    variant="solid"
                    leading-icon="i-lucide-mail"
                    label="Continue with email"
                    class="h-[52px] justify-center rounded-[14px] bg-[#1f1f1f] text-base font-semibold text-[#fafafa] shadow-[inset_0_0_0_1px_#2e2e2e] ring-0 hover:bg-[#262626] active:bg-[#262626] min-[960px]:h-12 min-[960px]:rounded-xl min-[960px]:text-[15px]"
                    :ui="{
                        base: 'gap-2 rounded-[14px]',
                        leadingIcon: 'size-[18px]',
                    }"
                    @click="emailStep = true"
                />
                <p class="pt-1 text-center text-xs text-[#737373]">By continuing you agree to the Terms and Privacy Policy.</p>
            </div>
        </div>
    </OnboardingFrame>
</template>
