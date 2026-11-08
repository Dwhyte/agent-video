<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import {
  agentLabel,
  filterForKind,
  lastUsedLabel,
  methodLabel,
  type ConnectionFilter,
  type ListedConnection,
} from "~/features/connections/presentation";

const props = defineProps<{
  connections: ListedConnection[];
  loading: boolean;
}>();

const emit = defineEmits<{
  instructions: [connection: ListedConnection];
  reconnect: [connection: ListedConnection];
  edit: [connection: ListedConnection];
  revoke: [connection: ListedConnection];
  new: [];
}>();

const filter = ref<ConnectionFilter>("all");
const menu = ref<ListedConnection | null>(null);

const chips: Array<{ id: ConnectionFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "claude", label: "Claude" },
  { id: "codex", label: "Codex" },
  { id: "grok", label: "Grok" },
];

const counts = computed(() => {
  const totals: Record<ConnectionFilter, number> = { all: props.connections.length, claude: 0, codex: 0, grok: 0 };

  for (const connection of props.connections) {
    totals[filterForKind(connection.kind)] += 1;
  }

  return totals;
});

const visible = computed(() =>
  props.connections.filter((connection) => filter.value === "all" || filterForKind(connection.kind) === filter.value),
);

const emptyLabel = computed(() => (filter.value === "all" ? "No connections" : `No ${agentLabel(filter.value)} connections`));

function addedOn(value: string | Date): string {
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function noteText(connection: ListedConnection): string {
  return connection.note?.trim() || "No note";
}

function openMenu(connection: ListedConnection): void {
  menu.value = connection;
}

function run(action: "instructions" | "reconnect" | "edit" | "revoke"): void {
  const connection = menu.value;

  if (!connection) {
    return;
  }

  menu.value = null;
  emit(action, connection);
}
</script>

<template>
  <div class="relative min-h-0 flex-1">
    <div class="h-full overflow-y-auto px-4 pt-3.5 pb-32 [scrollbar-width:none] md:px-8 md:pt-5 md:pb-10">
      <div class="flex flex-col gap-2.5 md:gap-3.5">
        <div class="flex items-center gap-1.5">
          <button
            v-for="chip in chips"
            :key="chip.id"
            type="button"
            class="inline-flex h-8 items-center gap-[5px] rounded-full px-3 text-[13px] font-medium md:h-[26px] md:px-[9px] md:text-xs"
            :class="filter === chip.id ? 'bg-[#fafafa] text-[#0a0a0a] shadow-[inset_0_0_0_1px_#fafafa]' : 'bg-transparent text-[#d4d4d4] shadow-[inset_0_0_0_1px_#262626]'"
            @click="filter = chip.id"
          >
            {{ chip.label }}
            <span :class="filter === chip.id ? 'text-[#525252]' : 'text-[#737373]'">{{ counts[chip.id] }}</span>
          </button>
          <div class="hidden min-w-2 flex-1 md:block" />
          <button type="button" class="settings-new hidden h-8 items-center gap-[7px] pr-3.5 pl-3 text-[13px] font-semibold md:inline-flex" @click="emit('new')">
            <UIcon name="i-lucide-plus" class="size-[15px]" />
            New connection
          </button>
        </div>

        <p v-if="loading" class="py-7 text-sm text-[#a3a3a3]">Loading connections</p>
        <div v-else class="flex flex-col">
          <article
            v-for="connection in visible"
            :key="connection.id"
            class="border-b border-[#1a1a1a] py-3.5 md:border-t md:border-b-0"
          >
            <button type="button" class="flex w-full items-center gap-3 text-left md:hidden" @click="openMenu(connection)">
              <span class="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#fafafa]">
                <AgentMark :kind="connection.kind" size="row" surface="light" />
              </span>
              <span class="min-w-0 flex-1 leading-snug">
                <span class="flex min-w-0 items-baseline gap-2">
                  <span class="truncate font-semibold">{{ connection.name }}</span>
                  <span class="shrink-0 text-xs text-[#737373]">{{ agentLabel(connection.kind) }}</span>
                </span>
                <span class="block truncate text-[13px]" :class="connection.note?.trim() ? 'text-[#a3a3a3]' : 'text-[#525252]'">{{ noteText(connection) }}</span>
                <span
                  class="mt-[3px] flex items-center gap-1.5 text-xs font-medium"
                  :class="lastUsedLabel(connection.lastUsedAt).used ? 'text-[#4ade80]' : 'text-[#facc15]'"
                >
                  <span class="size-1.5 rounded-full" :class="lastUsedLabel(connection.lastUsedAt).used ? 'bg-[#4ade80]' : 'bg-[#facc15]'" />
                  {{ lastUsedLabel(connection.lastUsedAt).text }}
                </span>
              </span>
              <UIcon name="i-lucide-ellipsis" class="size-[18px] shrink-0 text-[#737373]" />
            </button>

            <div class="hidden items-center gap-3.5 md:grid md:grid-cols-[32px_minmax(0,1fr)_200px_auto]">
              <span class="flex size-8 items-center justify-center rounded-[9px] bg-[#fafafa]">
                <AgentMark :kind="connection.kind" size="well" surface="light" />
              </span>
              <div class="min-w-0 leading-snug">
                <div class="flex min-w-0 items-baseline gap-2">
                  <span class="truncate font-medium">{{ connection.name }}</span>
                  <span class="shrink-0 text-xs text-[#737373]">{{ agentLabel(connection.kind) }} · {{ methodLabel(connection.kind) }}</span>
                </div>
                <span class="block truncate text-xs" :class="connection.note?.trim() ? 'text-[#a3a3a3]' : 'text-[#525252]'">{{ noteText(connection) }}</span>
              </div>
              <div class="leading-snug">
                <span
                  class="flex items-center gap-[7px] font-medium"
                  :class="lastUsedLabel(connection.lastUsedAt).used ? 'text-[#4ade80]' : 'text-[#facc15]'"
                >
                  <span class="size-[7px] rounded-[4px]" :class="lastUsedLabel(connection.lastUsedAt).used ? 'bg-[#4ade80]' : 'bg-[#facc15]'" />
                  {{ lastUsedLabel(connection.lastUsedAt).text }}
                </span>
                <span class="block text-xs text-[#737373]">Added {{ addedOn(connection.createdAt) }}</span>
              </div>
              <div class="flex items-center gap-1.5">
                <button type="button" class="settings-row h-7 px-[11px] text-xs font-medium" @click="emit('instructions', connection)">Instructions</button>
                <button type="button" class="settings-row h-7 px-[11px] text-xs font-medium" @click="emit('reconnect', connection)">Reconnect</button>
                <button type="button" class="settings-icon" aria-label="Edit" @click="emit('edit', connection)">
                  <UIcon name="i-lucide-pencil" class="size-3.5" />
                </button>
                <button type="button" class="settings-icon settings-icon-danger" aria-label="Revoke" @click="emit('revoke', connection)">
                  <UIcon name="i-lucide-trash-2" class="size-3.5" />
                </button>
              </div>
            </div>
          </article>
          <div v-if="!loading && visible.length === 0" class="flex flex-col gap-0.5 border-b border-[#1a1a1a] py-6 md:border-t md:border-b-0 md:py-7">
            <span class="font-medium">{{ emptyLabel }}</span>
            <span class="text-[13px] text-[#737373] md:text-xs">Add one with New connection.</span>
          </div>
          <div v-if="!loading" class="hidden border-t border-[#1a1a1a] md:block" />
        </div>
        <p class="text-[13px] text-pretty text-[#737373] md:text-xs">
          If an agent stops picking up notes, reconnect it. Claude and Grok sign in again; Codex gets a new key.
        </p>
      </div>
    </div>

    <div class="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-b from-transparent from-0% to-[#0a0a0a] to-40% pt-6 pr-20 pb-4 pl-4 md:hidden">
      <button type="button" class="settings-new pointer-events-auto inline-flex h-12 w-full items-center justify-center gap-2 text-[15px] font-semibold" @click="emit('new')">
        <UIcon name="i-lucide-plus" class="size-[17px]" />
        New connection
      </button>
    </div>

    <Teleport to="body">
      <div v-if="menu" class="fixed inset-0 z-[80] md:hidden">
        <button type="button" class="absolute inset-0 bg-black/55" aria-label="Close" @click="menu = null" />
        <div class="absolute inset-x-0 bottom-0 flex flex-col gap-3.5 rounded-t-[22px] bg-[#1a1a1a] px-4 pt-2 pb-[34px] shadow-[0_-1px_0_#2e2e2e]">
          <div class="mx-auto h-[5px] w-9 rounded-[3px] bg-[#404040]" />
          <div class="flex items-center gap-3 px-1">
            <span class="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#fafafa]">
              <AgentMark :kind="menu.kind" size="row" surface="light" />
            </span>
            <span class="min-w-0 flex-1 leading-snug">
              <span class="block truncate text-[17px] font-semibold">{{ menu.name }}</span>
              <span class="block truncate text-[13px] text-[#737373]">{{ agentLabel(menu.kind) }} · {{ methodLabel(menu.kind) }} · added {{ addedOn(menu.createdAt) }}</span>
            </span>
          </div>
          <div class="flex flex-col">
            <button type="button" class="flex min-h-[52px] items-center gap-3.5 border-t border-[#262626] px-1 text-left" @click="run('instructions')">
              <UIcon name="i-lucide-list-ordered" class="size-[18px] text-[#a3a3a3]" />
              <span class="flex-1 font-medium">Instructions</span>
              <UIcon name="i-lucide-chevron-right" class="size-4 text-[#525252]" />
            </button>
            <button type="button" class="flex min-h-[52px] items-center gap-3.5 border-t border-[#262626] px-1 text-left" @click="run('reconnect')">
              <UIcon name="i-lucide-refresh-cw" class="size-[18px] text-[#a3a3a3]" />
              <span class="flex-1 font-medium">Reconnect</span>
              <UIcon name="i-lucide-chevron-right" class="size-4 text-[#525252]" />
            </button>
            <button type="button" class="flex min-h-[52px] items-center gap-3.5 border-t border-[#262626] px-1 text-left" @click="run('edit')">
              <UIcon name="i-lucide-pencil" class="size-[18px] text-[#a3a3a3]" />
              <span class="flex-1 font-medium">Edit name and note</span>
              <UIcon name="i-lucide-chevron-right" class="size-4 text-[#525252]" />
            </button>
            <button type="button" class="flex min-h-[52px] items-center gap-3.5 border-t border-[#262626] px-1 text-left" @click="run('revoke')">
              <UIcon name="i-lucide-trash-2" class="size-[18px] text-[#f87171]" />
              <span class="flex-1 font-medium text-[#f87171]">Revoke</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style>
button.settings-new {
  border: 0;
  border-radius: 8px !important;
  background: #fafafa;
  color: #0a0a0a;
}

button.settings-new:hover {
  background: #ffffff;
}

@media (max-width: 767px) {
  button.settings-new {
    border-radius: 12px !important;
  }
}

button.settings-row {
  border: 0;
  border-radius: 8px !important;
  background: #262626;
  color: #fafafa;
}

button.settings-row:hover {
  background: #2e2e2e;
}

button.settings-icon {
  display: flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 8px !important;
  background: transparent;
  color: #a3a3a3;
}

button.settings-icon:hover {
  background: #1f1f1f;
  color: #fafafa;
}

button.settings-icon-danger:hover {
  color: #f87171;
}
</style>
