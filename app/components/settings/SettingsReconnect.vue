<script setup lang="ts">
import { agentLabel, usesKey } from "~/features/connections/presentation";

const open = defineModel<boolean>("open", { required: true });

const props = defineProps<{
  desktop: boolean;
  name: string;
  kind: string;
  phase: "confirm" | "ready";
  instructions: string | null;
  endpointUrl: string;
  pending?: boolean;
  error?: string;
}>();

const emit = defineEmits<{
  confirm: [];
}>();

const copied = ref(false);
let copyTimer: ReturnType<typeof setTimeout> | undefined;

const keyAgent = computed(() => usesKey(props.kind));
const label = computed(() => agentLabel(props.kind));
const title = computed(() => (props.phase === "confirm" ? `Reconnect ${props.name}?` : `Reconnect ${props.name}`));
const description = computed(() => {
  if (props.phase !== "confirm") {
    return "";
  }

  return keyAgent.value
    ? "This connection gets a new key. The current one stops working."
    : `${label.value} will ask you to sign in to Evie again. Projects and notes stay as they are.`;
});
const secret = computed(() => {
  const text = props.instructions;

  if (!text) {
    return null;
  }

  return text.match(/Authorization\s*=\s*"Bearer\s+([^"]+)"/)?.[1]
    ?? text.match(/Authorization:\s*Bearer\s+(\S+)/)?.[1]
    ?? null;
});
const codeText = computed(() => {
  if (props.kind === "grok_bot") {
    return props.instructions ?? "";
  }

  const token = secret.value ?? "";
  return `[mcp_servers.evie]\nenabled = true\nurl = "${props.endpointUrl}"\nhttp_headers = { Authorization = "Bearer ${token}" }`;
});
const copyLabel = computed(() => (copied.value ? "Copied" : "Copy setup"));
const readyNote = computed(() => (
  keyAgent.value
    ? `Evie made a new key. The old one stops working once ${label.value} uses this one.`
    : `${label.value} will ask you to sign in to Evie again. Projects and notes stay as they are.`
));

watch(open, (value) => {
  if (!value) {
    copied.value = false;
  }
});

async function copy(): Promise<void> {
  if (!codeText.value) {
    return;
  }

  try {
    await navigator.clipboard.writeText(codeText.value);
    copied.value = true;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copied.value = false;
    }, 1500);
  } catch {
    copied.value = false;
  }
}

onScopeDispose(() => {
  clearTimeout(copyTimer);
});
</script>

<template>
  <UModal
    v-if="desktop"
    v-model:open="open"
    :dismissible="!pending"
    :close="false"
    :title="title"
    :description="description"
    :ui="{
      overlay: 'bg-black/55',
      content: [
        'settings-confirm max-w-[calc(100vw-2rem)] gap-[18px] bg-[#1a1a1a] p-5 shadow-[inset_0_0_0_1px_#2e2e2e,0_30px_80px_rgba(0,0,0,0.6)] ring-0 divide-y-0',
        phase === 'ready' && keyAgent ? 'w-[480px]' : 'w-[420px]',
      ].join(' '),
      header: 'border-0 p-0 sm:p-0',
      wrapper: 'gap-1',
      title: 'text-[17px] font-semibold text-[#fafafa]',
      description: 'text-[13px] leading-snug text-[#a3a3a3]',
      body: 'p-0 sm:p-0',
      footer: 'flex-row! gap-2 p-0 sm:p-0',
    }"
  >
    <template v-if="phase === 'ready' || error" #body>
      <div v-if="phase === 'ready' && keyAgent" class="flex flex-col gap-3">
        <p class="flex gap-2 text-xs leading-normal text-[#facc15]">
          <UIcon name="i-lucide-info" class="mt-px size-3.5 shrink-0" />
          <span class="text-pretty">{{ readyNote }}</span>
        </p>
        <div class="flex flex-col gap-1.5">
          <span v-if="kind !== 'grok_bot'" class="text-xs font-semibold text-[#a3a3a3]">~/.codex/config.toml</span>
          <pre class="rounded-[10px] bg-[#0a0a0a] px-3.5 py-3 font-mono text-xs leading-[1.7] whitespace-pre-wrap break-all text-[#d4d4d4] shadow-[inset_0_0_0_1px_#222222]">{{ codeText }}</pre>
        </div>
      </div>
      <p v-else-if="phase === 'ready'" class="text-[13px] leading-snug text-[#a3a3a3]">{{ readyNote }}</p>
      <p v-if="error" class="text-[13px] text-[#f87171]">{{ error }}</p>
    </template>
    <template #footer>
      <template v-if="phase === 'confirm'">
        <UButton type="button" color="neutral" variant="solid" class="settings-confirm-btn settings-confirm-cancel h-10 flex-1 justify-center text-sm font-semibold" :disabled="pending" @click="open = false">
          Cancel
        </UButton>
        <UButton type="button" color="neutral" variant="solid" class="settings-confirm-btn settings-confirm-primary h-10 flex-1 justify-center text-sm font-semibold" :loading="pending" :disabled="pending" @click="emit('confirm')">
          Reconnect
        </UButton>
      </template>
      <template v-else-if="keyAgent">
        <UButton type="button" color="neutral" variant="solid" :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'" class="settings-confirm-btn settings-confirm-primary h-10 flex-1 justify-center text-sm font-semibold" @click="copy">
          {{ copyLabel }}
        </UButton>
        <UButton type="button" color="neutral" variant="solid" class="settings-confirm-btn settings-confirm-cancel h-10 px-4 text-sm font-medium" @click="open = false">
          Done
        </UButton>
      </template>
      <UButton v-else type="button" color="neutral" variant="solid" class="settings-confirm-btn settings-confirm-primary h-10 flex-1 justify-center text-sm font-semibold" @click="open = false">
        Done
      </UButton>
    </template>
  </UModal>
  <UDrawer
    v-else
    v-model:open="open"
    :handle="false"
    :dismissible="!pending"
    :title="title"
    :description="description"
    :ui="{
      overlay: 'bg-black/55',
      content: 'settings-sheet bg-[#1a1a1a]! ring-0',
      container: 'gap-[18px] overflow-y-auto px-4 pt-3.5 pb-[34px]',
      header: 'min-h-0 gap-1 border-0 p-0 px-1',
      title: 'text-[17px] font-semibold text-[#fafafa]',
      description: 'mt-0 text-sm leading-snug text-pretty text-[#a3a3a3]',
      body: 'p-0',
    }"
  >
    <template #body>
      <div v-if="phase === 'ready' && keyAgent" class="mb-3 flex flex-col gap-3">
        <p class="flex gap-2 text-[13px] leading-normal text-[#facc15]">
          <UIcon name="i-lucide-info" class="mt-px size-[15px] shrink-0" />
          <span class="text-pretty">{{ readyNote }}</span>
        </p>
        <pre class="rounded-[12px] bg-[#0a0a0a] px-3.5 py-3 font-mono text-xs leading-[1.7] whitespace-pre-wrap break-all text-[#d4d4d4] shadow-[inset_0_0_0_1px_#222222]">{{ codeText }}</pre>
      </div>
      <p v-else-if="phase === 'ready'" class="mb-3 text-sm leading-snug text-[#a3a3a3]">{{ readyNote }}</p>
      <p v-if="error" class="mb-3 text-[13px] text-[#f87171]">{{ error }}</p>
      <div class="flex flex-col gap-2">
        <template v-if="phase === 'confirm'">
          <UButton type="button" color="neutral" variant="solid" class="settings-confirm-btn settings-confirm-primary h-12 justify-center text-[15px] font-semibold" :loading="pending" :disabled="pending" @click="emit('confirm')">
            Reconnect
          </UButton>
          <UButton type="button" color="neutral" variant="solid" class="settings-confirm-btn settings-confirm-cancel h-12 justify-center text-[15px] font-semibold" :disabled="pending" @click="open = false">
            Cancel
          </UButton>
        </template>
        <template v-else-if="keyAgent">
          <UButton type="button" color="neutral" variant="solid" :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'" class="settings-confirm-btn settings-confirm-primary h-12 justify-center text-[15px] font-semibold" @click="copy">
            {{ copyLabel }}
          </UButton>
          <UButton type="button" color="neutral" variant="solid" class="settings-confirm-btn settings-confirm-cancel h-12 justify-center text-[15px] font-semibold" @click="open = false">
            Done
          </UButton>
        </template>
        <UButton v-else type="button" color="neutral" variant="solid" class="settings-confirm-btn settings-confirm-primary h-12 justify-center text-[15px] font-semibold" @click="open = false">
          Done
        </UButton>
      </div>
    </template>
  </UDrawer>
</template>
