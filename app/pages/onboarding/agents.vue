<script setup lang="ts">
import AgentMark from '~/components/onboarding/AgentMark.vue'
definePageMeta({
    layout: false,
    middleware: ['auth'],
    pageTransition: {
        name: 'onboarding-view',
        mode: 'out-in',
        duration: { enter: 220, leave: 120 },
    },
});

import { useCompleteOnboarding } from '~/features/onboarding/mutations';
const { mutateAsync: completeOnboarding, isLoading: completing } = useCompleteOnboarding();

import { useConnections } from '~/features/connections/queries';
const user = useAuthUser();
const { data: connections } = useConnections();
const pending = completing;
const errorMessage = ref('');
const agents = [
    {
        kind: 'claude',
        label: 'Claude',
        detail: 'Picks up each batch of notes',
        badge: 'Sign-in',
        soon: false,
    },
    {
        kind: 'codex',
        label: 'Codex',
        detail: 'Picks up each batch of notes',
        badge: 'Key',
        soon: false,
    },
    {
        kind: 'grok',
        label: 'Grok',
        detail: 'Edits while you watch',
        badge: 'Live',
        soon: false,
    },
    {
        kind: 'on-device',
        label: 'On-device',
        detail: 'Coming soon',
        badge: 'Local',
        soon: true,
    },
] as const;
function connected(kind: string): boolean {
    return connections.value?.some((connection) => connection.kind === kind && (kind !== 'codex' || connection.lastUsedAt !== null)) ?? false;
}
const hasConnection = computed(() => agents.some((agent) => connected(agent.kind)));
async function finish(): Promise<void> {
    errorMessage.value = '';
    try {
        await completeOnboarding();
        const signedIn = user.value;
        if (signedIn) await navigateTo('/');
    } catch (error: unknown) {
        errorMessage.value = error instanceof Error ? error.message : 'Could not complete onboarding. Please try again.';
    }
}
</script>

<template>
    <OnboardingFrame show-sign-out>
        <template #header>
            <UButton
                to="/onboarding"
                icon="i-lucide-chevron-left"
                color="neutral"
                variant="ghost"
                aria-label="Back to your name"
                class="-ml-2 size-10 justify-center rounded-full p-0 text-[#fafafa] hover:bg-white/5 active:bg-white/5"
                :ui="{ leadingIcon: 'size-[22px]' }"
            />
            <div class="flex flex-1 justify-start gap-1.5" aria-label="Onboarding step 2 of 2">
                <span class="h-1 w-[22px] rounded-sm bg-[#333333]" /><span class="h-1 w-[22px] rounded-sm bg-[#fafafa]" />
            </div>
        </template>
        <div class="hidden gap-1.5 min-[960px]:mb-5 min-[960px]:flex" aria-label="Onboarding step 2 of 2">
            <span class="h-1 w-[22px] rounded-sm bg-[#333333]" /><span class="h-1 w-[22px] rounded-sm bg-[#fafafa]" />
        </div>
        <div class="flex flex-col gap-3 pb-8 pt-9 min-[960px]:pb-5 min-[960px]:pt-0">
            <h1 class="text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] min-[960px]:text-[30px] min-[960px]:leading-[1.45]">
                Connect your agent
            </h1>
            <p class="text-[15px] leading-[1.45] text-[#a3a3a3]">Use the agent you already pay for. Connect once — every project can use it.</p>
        </div>
        <ul class="flex flex-col gap-2">
            <li
                v-for="agent in agents"
                :key="agent.kind"
                class="flex items-center gap-3 rounded-control bg-[#141414] p-3 shadow-[inset_0_0_0_1px_#333333]"
                :class="agent.soon ? 'opacity-50' : ''"
            >
                <span class="flex size-10 shrink-0 items-center justify-center min-[960px]:size-[38px]"><AgentMark :kind="agent.kind" /></span>
                <span class="min-w-0 flex-1 leading-[1.3]">
                    <span class="flex flex-wrap items-center gap-1.5"
                        ><span class="text-[15px] font-semibold">{{ agent.label }}</span
                        ><span class="rounded-[5px] bg-[#262626] px-1.5 py-px text-[11px] font-medium text-[#d4d4d4]">{{ agent.badge }}</span></span
                    >
                    <span class="mt-0.5 block text-[13px] text-[#a3a3a3]">{{ agent.detail }}</span>
                </span>
                <UButton
                    :to="!agent.soon ? `/onboarding/${agent.kind}` : undefined"
                    :icon="connected(agent.kind) ? 'i-lucide-check' : 'i-lucide-plus'"
                    :label="agent.soon ? 'Soon' : connected(agent.kind) ? 'Connected' : 'Connect'"
                    color="neutral"
                    variant="solid"
                    :disabled="agent.soon"
                    class="h-[34px] shrink-0 gap-[5px] rounded-control px-3 text-[13px] font-semibold shadow-none min-[960px]:h-8"
                    :class="
                        connected(agent.kind)
                            ? 'bg-[#14532d] text-[#86efac] hover:bg-[#166534] active:bg-[#166534]'
                            : 'bg-[#fafafa] text-[#0a0a0a] hover:bg-white active:bg-white disabled:bg-[#fafafa] disabled:opacity-100'
                    "
                    :ui="{ leadingIcon: 'size-3.5' }"
                />
            </li>
        </ul>
        <UButton
            label="Skip for now"
            color="neutral"
            variant="ghost"
            class="mt-3 min-h-11 w-full justify-center rounded-control px-4 text-[14px] font-normal text-[#a3a3a3] hover:bg-white/5 active:bg-white/5"
            :disabled="pending"
            @click="finish"
        />
        <template #footer>
            <p v-if="errorMessage" role="alert" class="text-error mb-3 text-[13px]">
                {{ errorMessage }}
            </p>
            <p class="pb-3 text-center text-[12px] text-[#737373] min-[960px]:hidden">
                Evie only shares the reel and your notes. Change this anytime in Connections.
            </p>
            <div class="flex items-center gap-2">
                <UButton variant="solid"
                    label="Continue"
                    color="primary"
                    :loading="pending"
                    :disabled="!hasConnection"
                    class="h-[52px] flex-1 justify-center rounded-control text-[16px] font-semibold disabled:bg-[#262626] disabled:text-[#737373] min-[960px]:h-12 min-[960px]:text-[15px]"
                    @click="finish"
                />
            </div>
        </template>
    </OnboardingFrame>
</template>
