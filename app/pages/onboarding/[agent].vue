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
import { useConnections } from '~/features/connections/queries';
import { resolveMcpUrl } from '~/features/connections/endpoint';
import { useCreateMcpToken } from '~/features/connections/mutations';
const { mutateAsync: completeOnboarding, isLoading: completing } = useCompleteOnboarding();
const config = useRuntimeConfig();
const endpointUrl = resolveMcpUrl(config.public.siteUrl, config.public.mcpUrl);
const { data: connections, refetch: refreshConnections } = useConnections();
const { mutateAsync: createToken } = useCreateMcpToken();
const route = useRoute();
const user = useAuthUser();

const agent = computed(() => String(route.params.agent));

const known = computed(() => agent.value === 'claude' || agent.value === 'grok' || agent.value === 'codex');

const issuedConfig = ref('');
const copied = ref(false);
const finishing = completing;
const errorMessage = ref('');

const connection = computed(() => connections.value?.find((item) => item.kind === agent.value) ?? null);

const waitingForUse = computed(() => agent.value === 'codex' && connection.value !== null && connection.value.lastUsedAt === null);

const connected = computed(() => {
    if (!connection.value) {
        return false;
    }

    if (agent.value === 'codex') {
        return connection.value.lastUsedAt !== null;
    }

    return true;
});

const agentLabel = computed(() => {
    if (agent.value === 'codex') {
        return 'Codex';
    }

    if (agent.value === 'grok') {
        return 'Grok';
    }

    return 'Claude';
});

const title = computed(() => {
    if (agent.value === 'codex') {
        return 'Connect Codex';
    }

    if (agent.value === 'grok') {
        return 'Connect Grok';
    }

    return 'Connect Claude';
});

const settingsUrl = computed(() => (agent.value === 'grok' ? 'https://grok.com/connectors' : 'https://claude.ai/settings/connectors'));

const prompt = 'List my Evie projects.';

let pollTimer: ReturnType<typeof setInterval> | undefined;
let disposed = false;

onMounted(async () => {
    if (!known.value) {
        await navigateTo('/onboarding/agents');

        return;
    }

    try {
        if (agent.value === 'codex' && !connection.value) {
            issuedConfig.value = (await createToken('codex')).config;
            await refreshConnections(true);
        }
        if (disposed) return;
        pollTimer = setInterval(() => {
            void refreshConnections().catch((error: unknown) => {
                errorMessage.value = error instanceof Error ? error.message : 'Could not refresh the connection.';
            });
        }, 3000);
    } catch (error) {
        errorMessage.value = error instanceof Error ? error.message : 'Could not prepare the connection.';
    }
});

onUnmounted(() => {
    disposed = true;
    if (pollTimer) {
        clearInterval(pollTimer);
    }
});

async function copy(value: string): Promise<void> {
    try {
        await navigator.clipboard.writeText(value);
        copied.value = true;
    } catch {
        errorMessage.value = 'Could not copy. Select and copy the text above.';
    }
}

async function finish(): Promise<void> {
    try {
        await completeOnboarding();
        const signedIn = user.value;

        if (signedIn) {
            await navigateTo('/');
        }
    } catch (error: unknown) {
        errorMessage.value = error instanceof Error ? error.message : 'Could not complete onboarding. Please try again.';
    }
}
</script>

<template>
    <OnboardingFrame show-sign-out :content-width="connected ? 420 : agent === 'codex' ? 460 : 440">
        <template v-if="!connected" #header>
            <UButton
                to="/onboarding/agents"
                icon="i-lucide-chevron-left"
                color="neutral"
                variant="ghost"
                aria-label="All agents"
                class="-ml-2 size-10 justify-center rounded-full p-0 text-[#fafafa] hover:bg-white/5 active:bg-white/5"
                :ui="{ leadingIcon: 'size-[22px]' }"
            />
        </template>
        <div v-if="known" class="flex flex-1 flex-col">
            <UButton
                v-if="!connected"
                to="/onboarding/agents"
                icon="i-lucide-chevron-left"
                label="All agents"
                color="neutral"
                variant="ghost"
                class="-ml-3 mb-[22px] hidden min-h-10 self-start rounded-control px-3 py-2 text-[13px] font-normal text-[#a3a3a3] hover:bg-white/5 active:bg-white/5 min-[960px]:inline-flex"
                :ui="{ leadingIcon: 'size-4' }"
            />
            <div v-if="connected" class="flex flex-1 flex-col justify-center gap-6 min-[960px]:gap-[26px]">
                <span class="relative flex size-[60px] items-center justify-center min-[960px]:size-14">
                    <AgentMark :kind="agent" size="success" />
                    <span
                        class="absolute -bottom-1.5 -right-1.5 flex size-[26px] items-center justify-center rounded-full bg-[#16a34a] text-white ring-[3px] ring-black min-[960px]:size-6 min-[960px]:ring-[#0a0a0a]"
                        ><UIcon name="i-lucide-check" class="size-[15px]"
                    /></span>
                </span>
                <div class="flex flex-col gap-2">
                    <h1 class="text-[28px] font-semibold tracking-[-0.02em] min-[960px]:text-[30px]">{{ agentLabel }} is connected</h1>
                    <p class="text-pretty text-[15px] text-[#a3a3a3]">
                        When you send a batch of notes, {{ agentLabel }} picks it up. To check it works, ask {{ agentLabel }}:
                    </p>
                </div>
                <div class="flex items-center gap-2.5 rounded-control bg-[#141414] p-1.5 pl-3.5 shadow-[inset_0_0_0_1px_#333333] min-[960px]:p-3.5">
                    <p class="min-w-0 flex-1 text-[15px]">“{{ prompt }}”</p>
                    <UButton
                        :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
                        :label="copied ? 'Copied' : 'Copy'"
                        color="neutral"
                        variant="solid"
                        class="copy-button"
                        :ui="{ leadingIcon: 'size-3.5' }"
                        @click="copy(prompt)"
                    />
                </div>
            </div>
            <template v-else>
                <div class="flex flex-col gap-3.5 pb-5 pt-3 min-[960px]:pb-[22px] min-[960px]:pt-0">
                    <span class="flex size-11 items-center justify-center"><AgentMark :kind="agent" size="header" /></span>
                    <div class="flex flex-col gap-1.5 min-[960px]:gap-2">
                        <h1 class="text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] min-[960px]:text-[30px] min-[960px]:leading-[1.45]">
                            {{ title }}
                        </h1>
                        <p class="text-pretty text-[15px] text-[#a3a3a3]">
                            {{
                                agent === 'codex'
                                    ? 'Codex connects with a private key. Evie just made one for this connection.'
                                    : `You add Evie from inside ${agentLabel}. About a minute, and there are no keys to copy.`
                            }}
                        </p>
                    </div>
                </div>
                <div v-if="agent === 'codex'" class="flex flex-col gap-1.5">
                    <div class="flex items-center justify-between gap-2 text-[13px]">
                        <p class="font-semibold text-[#a3a3a3]">Add to ~/.codex/config.toml</p>
                        <span class="flex shrink-0 items-center gap-[5px] text-[12px] text-[#facc15]"
                            ><UIcon name="i-lucide-key-round" class="size-[13px]" />Shown once</span
                        >
                    </div>
                    <pre
                        class="whitespace-pre-wrap break-all rounded-control bg-[#141414] p-3 font-mono text-[11px] leading-[1.65] text-[#d4d4d4] shadow-[inset_0_0_0_1px_#333333] min-[960px]:p-3.5 min-[960px]:text-[12px] min-[960px]:leading-[1.7]"
                        >{{ issuedConfig || (connection ? 'This key was already issued. It is only shown once.' : 'Waiting for the key…') }}</pre>
                    <p class="text-pretty text-[13px] text-[#a3a3a3]">
                        Add this to Codex’s MCP server settings, then ask it to list your Evie projects.
                    </p>
                </div>
                <ol v-else class="flex flex-col">
                    <li class="flex gap-3.5 pb-5 min-[960px]:pb-[18px]">
                        <span class="step-number" :class="copied ? 'bg-[#14532d] text-[#86efac]' : 'bg-[#262626]'"
                            ><UIcon v-if="copied" name="i-lucide-check" class="size-[13px]" /><template v-else>1</template></span
                        >
                        <div class="flex min-w-0 flex-1 flex-col gap-2.5">
                            <p class="text-[15px] font-semibold">Copy Evie’s server URL</p>
                            <div
                                class="flex h-11 items-center gap-2 rounded-control bg-[#141414] pl-3 pr-1 shadow-[inset_0_0_0_1px_#333333] min-[960px]:h-10 "
                            >
                                <p class="min-w-0 flex-1 truncate font-mono text-[12px] text-[#d4d4d4]">
                                    {{ endpointUrl || 'Loading server URL…' }}
                                </p>
                                <UButton
                                    :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
                                    :label="copied ? 'Copied' : 'Copy'"
                                    color="neutral"
                                    variant="solid"
                                    class="copy-button"
                                    :disabled="!endpointUrl"
                                    :ui="{ leadingIcon: 'size-3.5' }"
                                    @click="copy(endpointUrl ?? '')"
                                />
                            </div>
                        </div>
                    </li>
                    <li class="flex gap-3.5 pb-5 min-[960px]:pb-[18px]">
                        <span class="step-number bg-[#262626]">2</span>
                        <div class="flex min-w-0 flex-1 flex-col gap-2.5">
                            <div class="flex flex-col gap-[3px]">
                                <p class="text-[15px] font-semibold">Add it as a connector in {{ agentLabel }}</p>
                                <p class="text-pretty text-[13px] text-[#a3a3a3]">
                                    {{
                                        agent === 'grok'
                                            ? 'Settings → Connectors → Add connector. Paste the URL, then choose Sign in.'
                                            : 'Settings → Connectors → Add custom connector. Paste the URL, then choose Sign in.'
                                    }}
                                </p>
                            </div>
                            <UButton variant="solid"
                                :to="settingsUrl"
                                external
                                target="_blank"
                                rel="noopener noreferrer"
                                :label="`Open ${agentLabel} settings`"
                                trailing-icon="i-lucide-arrow-up-right"
                                color="neutral"
                                class="hidden h-9 self-start rounded-control bg-[#fafafa] px-3.5 text-[13px] font-semibold text-[#0a0a0a] hover:bg-white active:bg-white min-[960px]:inline-flex"
                                :ui="{ trailingIcon: 'size-3.5' }"
                            />
                        </div>
                    </li>
                    <li class="flex gap-3.5">
                        <span class="step-number bg-[#262626]">3</span>
                        <div class="flex flex-col gap-[3px]">
                            <p class="text-[15px] font-semibold">Allow access on the Evie page</p>
                            <p class="text-pretty text-[13px] text-[#a3a3a3]">
                                {{ agentLabel }} opens it in your browser. Afterwards, come back here.
                            </p>
                        </div>
                    </li>
                </ol>
            </template>
        </div>
        <template #footer>
            <p v-if="errorMessage" role="alert" class="text-error mb-3 text-[13px]">
                {{ errorMessage }}
            </p>
            <div v-if="connected" class="flex flex-col gap-1.5 min-[960px]:flex-row min-[960px]:items-center min-[960px]:gap-2">
                <UButton variant="solid" label="Continue" color="primary" :loading="finishing" class="continue-action min-[960px]:flex-1" @click="finish" />
                <UButton
                    to="/onboarding/agents"
                    label="Add another agent"
                    color="neutral"
                    variant="ghost"
                    class="h-12 justify-center px-4 text-[15px] font-normal text-[#a3a3a3] hover:bg-white/5 active:bg-white/5 min-[960px]:text-[14px]"
                />
            </div>
            <div v-else class="flex flex-col gap-2.5 min-[960px]:gap-5">
                <UButton variant="solid"
                    v-if="agent === 'codex'"
                    :label="copied ? 'Copied' : 'Copy setup'"
                    :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
                    color="neutral"
                    class="primary-action min-[960px]:order-0 order-2"
                    :disabled="!issuedConfig"
                    :ui="{ leadingIcon: 'size-4' }"
                    @click="copy(issuedConfig)"
                />
                <div
                    class="flex h-11 shrink-0 items-center gap-2.5 rounded-control bg-[#141414] px-3.5 text-[14px] text-[#d4d4d4] shadow-[inset_0_0_0_1px_#333333] min-[960px]:h-12"
                    role="status"
                >
                    <UIcon name="i-lucide-loader-circle" class="size-4 shrink-0 animate-spin motion-reduce:animate-none" /><span>{{
                        agent === 'codex'
                            ? waitingForUse || connection
                                ? 'Waiting for Codex’s first call…'
                                : 'Preparing a key…'
                            : `Waiting for ${agentLabel} to connect…`
                    }}</span>
                </div>
                <UButton variant="solid"
                    v-if="agent !== 'codex'"
                    :to="settingsUrl"
                    external
                    target="_blank"
                    rel="noopener noreferrer"
                    :label="`Open ${agentLabel} settings`"
                    trailing-icon="i-lucide-arrow-up-right"
                    color="neutral"
                    class="primary-action min-[960px]:hidden"
                    :ui="{ trailingIcon: 'size-[17px]' }"
                />
            </div>
        </template>
    </OnboardingFrame>
</template>

<style scoped>
@reference "../../assets/css/main.css";
.step-number {
    @apply flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold;
}
.copy-button {
    @apply h-9 shrink-0 gap-1.5 rounded-control bg-[#262626] px-3 text-[13px] font-semibold text-[#fafafa] hover:bg-[#333333] active:bg-[#333333] min-[960px]:h-8 ;
}
.continue-action {
    @apply h-[52px] justify-center rounded-control text-[16px] font-semibold min-[960px]:h-12 min-[960px]:text-[15px];
}
.primary-action {
    @apply h-[52px] justify-center rounded-control bg-[#fafafa] text-[16px] font-semibold text-[#0a0a0a] hover:bg-white active:bg-white min-[960px]:h-12 min-[960px]:text-[15px];
}
</style>
