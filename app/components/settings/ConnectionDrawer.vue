<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import {
  agentLabel,
  filterForKind,
  methodLabel,
  usesKey,
  type AgentChoice,
} from "~/features/connections/presentation";

const open = defineModel<boolean>("open", { required: true });

const props = defineProps<{
  desktop: boolean;
  purpose: "new" | "edit" | "instructions" | "reconnect";
  phase: "form" | "instructions";
  tokenKind: string;
  name: string;
  note: string;
  instructions: string | null;
  reconnecting: boolean;
  busy: boolean;
  error: string;
  endpointUrl: string;
}>();

const emit = defineEmits<{
  continue: [draft: { kind: AgentChoice; name: string; note: string }];
  save: [draft: { name: string; note: string }];
}>();

const options: Array<{ id: AgentChoice; label: string }> = [
  { id: "claude", label: "Claude" },
  { id: "codex", label: "Codex" },
  { id: "grok", label: "Grok" },
];

const kind = ref<AgentChoice>("claude");
const draftName = ref("");
const draftNote = ref("");
const copied = ref(false);
let copyTimer: ReturnType<typeof setTimeout> | undefined;

const locked = computed(() => props.purpose === "edit");
const shownKind = computed(() => (props.phase === "form" ? kind.value : props.tokenKind));
const keyAgent = computed(() => usesKey(shownKind.value));
const heading = computed(() => {
  if (props.phase === "form") {
    return props.purpose === "edit" ? "Edit connection" : "New connection";
  }

  if (props.purpose === "reconnect") {
    return `Reconnect ${props.name || agentLabel(shownKind.value)}`;
  }

  return props.name || agentLabel(shownKind.value);
});
const subtitle = computed(() => {
  if (props.phase === "form") {
    return props.purpose === "edit"
      ? "The agent can’t change. Revoke and add a new one instead."
      : "Pick an agent. Setup steps come next.";
  }

  const label = agentLabel(shownKind.value);
  return keyAgent.value ? `${label} · connects with a key` : `${label} · connects by signing in`;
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
const steps = computed(() => {
  const allow = props.desktop ? "click" : "tap";

  if (props.tokenKind === "grok_bot") {
    return ["Replace the Grok Bot connector with the key below."];
  }

  if (shownKind.value === "codex" || shownKind.value === "chatgpt") {
    const file = props.desktop
      ? "Add this to ~/.codex/config.toml, or in Codex go to Settings → MCP servers → Add → Streamable HTTP."
      : "Add this to ~/.codex/config.toml on your computer, or in Codex go to Settings → MCP servers → Add → Streamable HTTP.";

    return [file, "Restart Codex. It shows as connected after its first call."];
  }

  if (filterForKind(shownKind.value) === "grok") {
    return [
      "Go to grok.com/connectors → New Connector → Custom, and paste the server URL.",
      `Sign in to Evie and ${allow} Allow. There are no keys to copy.`,
      "Custom connectors need a paid Grok plan.",
    ];
  }

  return [
    "In Claude, open Settings → Connectors → Add custom connector, and paste the server URL.",
    "Choose “Sign in now” and “Use Claude’s published identity”. Leave request headers empty.",
    `Sign in to Evie and ${allow} Allow. There are no keys to copy.`,
  ];
});
const infoNote = computed(() => {
  if (props.phase !== "instructions") {
    return "";
  }

  const label = agentLabel(shownKind.value);

  if (props.purpose === "reconnect" || props.reconnecting) {
    return keyAgent.value
      ? `Evie made a new key. The old one stops working once ${label} uses this one.`
      : `${label} will ask you to sign in to Evie again. Projects and notes stay as they are.`;
  }

  if (keyAgent.value && !secret.value) {
    return "The key was only shown when it was made. Reconnect to get a new one.";
  }

  return "";
});
const codeLabel = computed(() => {
  if (props.tokenKind === "grok_bot") {
    return "Connector";
  }

  return keyAgent.value ? "~/.codex/config.toml" : "Server URL";
});
const codeText = computed(() => {
  if (props.tokenKind === "grok_bot") {
    return props.instructions || "The key was only shown when the connection was created.";
  }

  if (keyAgent.value) {
    const token = secret.value ?? "evie_••••••••";
    return `[mcp_servers.evie]\nenabled = true\nurl = "${props.endpointUrl}"\nhttp_headers = { Authorization = "Bearer ${token}" }`;
  }

  return props.endpointUrl || "Loading server URL…";
});
const copyLabel = computed(() => {
  if (copied.value) {
    return "Copied";
  }

  return keyAgent.value ? "Copy setup" : "Copy server URL";
});
const saveLabel = computed(() => (props.purpose === "edit" ? "Save" : "Continue"));

watch(
  () => [open.value, props.purpose, props.tokenKind, props.name, props.note] as const,
  () => {
    if (!open.value || props.phase !== "form") {
      return;
    }

    kind.value = filterForKind(props.tokenKind);
    draftName.value = props.name;
    draftNote.value = props.note;
    copied.value = false;
  },
  { immediate: true },
);

function selectKind(next: AgentChoice): void {
  if (locked.value) {
    return;
  }

  kind.value = next;
}

function submit(): void {
  if (props.busy) {
    return;
  }

  if (props.purpose === "edit") {
    emit("save", { name: draftName.value, note: draftNote.value });
    return;
  }

  emit("continue", { kind: kind.value, name: draftName.value, note: draftNote.value });
}

async function copy(): Promise<void> {
  if (!codeText.value || codeText.value.startsWith("Loading")) {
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
  <UDrawer
    v-model:open="open"
    :direction="desktop ? 'right' : 'bottom'"
    :inset="desktop"
    :handle="false"
    :title="heading"
    :description="subtitle"
    :ui="{
      overlay: 'bg-black/55',
      content: desktop
        ? 'settings-drawer bg-panel! ring-0 shadow-[inset_0_0_0_1px_var(--av-line),-24px_0_60px_rgba(0,0,0,0.5)]'
        : 'settings-tall-sheet bg-well! ring-0',
      container: 'flex h-full min-h-0 w-full flex-col gap-0 overflow-hidden p-0',
      header: 'shrink-0 items-center gap-3 border-0 px-4 pt-1 pb-0 md:border-b md:border-hairline md:px-5 md:pt-5 md:pb-4',
      body: 'flex min-h-0 flex-1 flex-col gap-[22px] overflow-y-auto px-4 [scrollbar-width:none] md:gap-6 md:px-5 md:py-5',
      footer: 'flex-row! shrink-0 items-center gap-2 border-0 px-4 pt-4 pb-[34px] md:border-t md:border-hairline md:px-5 md:py-4',
    }"
  >
    <template #header>
        <header class="flex min-w-0 flex-1 items-center gap-3">
          <span
            v-if="phase !== 'form'"
            class="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-raised shadow-[inset_0_0_0_1px_var(--av-line-strong)] md:size-8 md:rounded-[9px]"
          >
            <AgentMark :kind="shownKind" :size="desktop ? 'well' : 'row'" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-[17px] leading-snug font-semibold md:text-[15px]">{{ heading }}</span>
            <span class="block text-[13px] text-pretty text-fg-4 md:text-xs">{{ subtitle }}</span>
          </span>
          <button
            type="button"
            class="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-line text-fg md:size-7 md:rounded-[8px] md:bg-hairline md:text-fg-3 md:hover:bg-line md:hover:text-fg"
            aria-label="Close"
            @click="open = false"
          >
            <UIcon name="i-lucide-x" class="size-[18px] md:size-3.5" />
          </button>
        </header>
    </template>
    <template #body>
          <template v-if="phase === 'form'">
            <div class="flex flex-col gap-2">
              <span class="text-[13px] font-semibold text-fg-3 md:text-xs">Agent</span>
              <div class="flex flex-col gap-2 md:hidden">
                <button
                  v-for="option in options"
                  :key="option.id"
                  type="button"
                  class="flex min-h-14 items-center gap-3 rounded-[12px] py-0 pr-3.5 pl-3 text-left"
                  :class="kind === option.id ? 'shadow-[inset_0_0_0_2px_var(--av-link)]' : 'shadow-[inset_0_0_0_1px_var(--av-line)]'"
                  :style="locked && kind !== option.id ? { opacity: 0.35 } : undefined"
                  :aria-pressed="kind === option.id"
                  @click="selectKind(option.id)"
                >
                  <span class="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-raised shadow-[inset_0_0_0_1px_var(--av-line-strong)]">
                    <AgentMark :kind="option.id" size="well" />
                  </span>
                  <span class="min-w-0 flex-1 font-medium">{{ option.label }}</span>
                  <span class="text-[13px] text-fg-4">{{ methodLabel(option.id) }}</span>
                </button>
              </div>
              <div class="hidden grid-cols-3 gap-2 md:grid">
                <button
                  v-for="option in options"
                  :key="`desk-${option.id}`"
                  type="button"
                  class="flex min-h-24 flex-col justify-between gap-3 rounded-[12px] p-3 text-left"
                  :class="[
                    kind === option.id ? 'shadow-[inset_0_0_0_2px_var(--av-link)]' : 'shadow-[inset_0_0_0_1px_var(--av-line)]',
                    locked ? 'cursor-default' : 'cursor-pointer',
                  ]"
                  :style="locked && kind !== option.id ? { opacity: 0.35 } : undefined"
                  :aria-pressed="kind === option.id"
                  @click="selectKind(option.id)"
                >
                  <span class="flex size-7 items-center justify-center rounded-[8px] bg-raised shadow-[inset_0_0_0_1px_var(--av-line-strong)]">
                    <AgentMark :kind="option.id" size="tile" />
                  </span>
                  <span class="leading-snug">
                    <span class="block font-medium">{{ option.label }}</span>
                    <span class="block text-xs text-fg-4">{{ methodLabel(option.id) }}</span>
                  </span>
                </button>
              </div>
            </div>
            <label class="flex flex-col gap-1.5">
              <span class="flex items-baseline">
                <span class="flex-1 text-[13px] font-semibold text-fg-3 md:text-xs">Name</span>
                <span class="text-xs text-fg-5">Optional</span>
              </span>
              <input
                v-model="draftName"
                type="text"
                :placeholder="agentLabel(kind)"
                class="settings-panel-field h-11 px-3 text-[15px] md:h-[34px] md:px-2.5 md:text-[13px]"
              />
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="flex items-baseline">
                <span class="flex-1 text-[13px] font-semibold text-fg-3 md:text-xs">Note</span>
                <span class="text-xs text-fg-5">Optional</span>
              </span>
              <textarea
                v-model="draftNote"
                rows="3"
                placeholder="Like “Work laptop”"
                class="settings-panel-field resize-none px-3 py-2.5 text-[15px] leading-snug md:px-2.5 md:py-2 md:text-[13px]"
              />
            </label>
          </template>
          <template v-else>
            <p v-if="infoNote" class="flex gap-2 text-[13px] leading-normal text-warn md:text-xs">
              <UIcon name="i-lucide-info" class="mt-px size-[15px] shrink-0 md:size-3.5" />
              <span class="text-pretty">{{ infoNote }}</span>
            </p>
            <div class="flex flex-col">
              <div v-for="(step, index) in steps" :key="step" class="flex gap-3.5 border-t border-hairline py-3 md:border-subtle">
                <span class="flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-fg-3 shadow-[inset_0_0_0_1px_var(--av-line-strong)] md:size-[22px] md:text-[11px]">
                  {{ index + 1 }}
                </span>
                <span class="text-pretty text-fg-2">{{ step }}</span>
              </div>
              <div class="border-t border-hairline md:border-subtle" />
            </div>
            <div class="flex flex-col gap-1.5">
              <span class="text-[13px] font-semibold text-fg-3 md:text-xs">{{ codeLabel }}</span>
              <pre class="rounded-[12px] bg-page px-3.5 py-3 font-mono text-xs leading-[1.7] whitespace-pre-wrap break-all text-fg-2 shadow-[inset_0_0_0_1px_var(--av-line)] md:rounded-[10px]">{{ codeText }}</pre>
            </div>
          </template>
          <p v-if="error" class="text-[13px] text-bad">{{ error }}</p>
    </template>
    <template #footer>
          <button
            v-if="phase === 'form'"
            type="button"
            class="settings-panel-primary h-12 w-full text-[15px] font-semibold md:h-9 md:w-auto md:flex-1 md:text-[13px]"
            :disabled="busy"
            @click="submit"
          >
            {{ busy ? "Working…" : saveLabel }}
          </button>
          <button
            v-else
            type="button"
            class="settings-panel-primary inline-flex h-12 w-full items-center justify-center gap-2 text-[15px] font-semibold md:h-9 md:w-auto md:flex-1 md:text-[13px]"
            @click="copy"
          >
            <UIcon :name="copied ? 'i-lucide-check' : 'i-lucide-copy'" class="size-4 md:size-3.5" />
            {{ copyLabel }}
          </button>
          <button type="button" class="settings-panel-quiet hidden h-9 px-4 text-[13px] font-medium md:inline-flex md:items-center" @click="open = false">
            {{ phase === "form" ? "Cancel" : "Done" }}
          </button>
    </template>
  </UDrawer>
</template>

<style>
.settings-drawer {
  width: 440px !important;
  max-width: calc(100vw - 2rem) !important;
}

.settings-tall-sheet {
  top: 54px !important;
  right: 0 !important;
  bottom: 0 !important;
  left: 0 !important;
  margin-top: 0 !important;
  height: auto !important;
  max-height: none !important;
  border-radius: 24px 24px 0 0 !important;
  background: var(--av-well) !important;
  box-shadow: 0 -1px 0 var(--av-line-2) !important;
}

.settings-tall-sheet::before {
  content: "";
  display: block;
  width: 36px;
  height: 5px;
  margin: 8px auto 0;
  border-radius: 3px;
  background: var(--av-fg-6);
  flex: none;
}

.settings-panel-field {
  width: 100%;
  box-sizing: border-box;
  border: 0;
  border-radius: 10px !important;
  background: transparent;
  color: var(--av-fg);
  box-shadow: inset 0 0 0 1px var(--av-line) !important;
  outline: none !important;
}

.settings-panel-field::placeholder {
  color: var(--av-fg-5);
}

.settings-panel-field:focus,
.settings-panel-field:focus-visible {
  box-shadow: inset 0 0 0 1px #0011ff !important;
}

@media (min-width: 768px) {
  .settings-panel-field {
    border-radius: 8px !important;
  }
}

button.settings-panel-primary {
  border: 0;
  border-radius: 12px !important;
  background: var(--av-fg);
  color: var(--av-page);
}

button.settings-panel-primary:hover {
  background: var(--av-fg-max);
}

button.settings-panel-primary:disabled {
  opacity: 0.6;
}

@media (min-width: 768px) {
  button.settings-panel-primary {
    border-radius: 9px !important;
  }
}

button.settings-panel-quiet {
  border: 0;
  border-radius: 9px !important;
  background: var(--av-line);
  color: var(--av-fg);
}

button.settings-panel-quiet:hover {
  background: var(--av-line-2);
}
</style>
