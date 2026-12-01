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
const menuOpen = ref(false);

const menuDetail = computed(() => {
  const connection = menu.value;

  if (!connection) {
    return "";
  }

  return `${agentLabel(connection.kind)} · ${methodLabel(connection.kind)} · added ${addedOn(connection.createdAt)}`;
});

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
  menuOpen.value = true;
}

function run(action: "instructions" | "reconnect" | "edit" | "revoke"): void {
  const connection = menu.value;

  if (!connection) {
    return;
  }

  menuOpen.value = false;
  emit(action, connection);
}
</script>

<template>
  <div class="relative flex min-h-0 flex-1 flex-col">
    <div class="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-6 [scrollbar-width:none] md:px-8 md:pt-5 md:pb-10">
      <div class="flex flex-col gap-2.5 md:gap-3.5">
        <div class="hidden items-center gap-3 md:flex">
          <button
            v-for="chip in chips"
            :key="chip.id"
            type="button"
            class="hidden h-[26px] items-center gap-[5px] rounded-full px-[9px] text-xs font-medium md:inline-flex"
            :class="filter === chip.id ? 'bg-fg text-page shadow-[inset_0_0_0_1px_var(--av-fg)]' : 'bg-transparent text-fg-2 shadow-[inset_0_0_0_1px_var(--av-line)]'"
            @click="filter = chip.id"
          >
            {{ chip.label }}
            <span :class="filter === chip.id ? 'text-fg-5' : 'text-fg-4'">{{ counts[chip.id] }}</span>
          </button>
          <div class="hidden min-w-2 flex-1 md:block" />
          <button type="button" class="settings-new inline-flex h-10 shrink-0 items-center gap-[7px] pr-3.5 pl-3 text-[13px] font-semibold md:h-8" @click="emit('new')">
            <UIcon name="i-lucide-plus" class="size-[15px]" />
            New connection
          </button>
        </div>

        <p v-if="loading" class="py-7 text-sm text-fg-3">Loading connections</p>
        <div v-else class="flex flex-col">
          <article
            v-for="connection in visible"
            :key="connection.id"
            class="border-b border-subtle py-3.5 md:border-t md:border-b-0"
          >
            <button type="button" class="flex w-full items-center gap-3 text-left md:hidden" @click="openMenu(connection)">
              <span class="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-raised shadow-[inset_0_0_0_1px_var(--av-line-strong)]">
                <AgentMark :kind="connection.kind" size="row" />
              </span>
              <span class="min-w-0 flex-1 leading-snug">
                <span class="flex min-w-0 items-baseline gap-2">
                  <span class="truncate font-semibold">{{ connection.name }}</span>
                  <span class="shrink-0 text-xs text-fg-4">{{ agentLabel(connection.kind) }}</span>
                </span>
                <span class="block truncate text-[13px]" :class="connection.note?.trim() ? 'text-fg-3' : 'text-fg-5'">{{ noteText(connection) }}</span>
                <span
                  class="mt-[3px] flex items-center gap-1.5 text-xs font-medium"
                  :class="lastUsedLabel(connection.lastUsedAt).used ? 'text-ok' : 'text-warn'"
                >
                  <span class="size-1.5 rounded-full" :class="lastUsedLabel(connection.lastUsedAt).used ? 'bg-ok' : 'bg-warn-fill'" />
                  {{ lastUsedLabel(connection.lastUsedAt).text }}
                </span>
              </span>
              <UIcon name="i-lucide-ellipsis" class="size-[18px] shrink-0 text-fg-4" />
            </button>

            <div class="hidden items-center gap-3.5 md:grid md:grid-cols-[32px_minmax(0,1fr)_200px_auto]">
              <span class="flex size-8 items-center justify-center rounded-[9px] bg-raised shadow-[inset_0_0_0_1px_var(--av-line-strong)]">
                <AgentMark :kind="connection.kind" size="well" />
              </span>
              <div class="min-w-0 leading-snug">
                <div class="flex min-w-0 items-baseline gap-2">
                  <span class="truncate font-medium">{{ connection.name }}</span>
                  <span class="shrink-0 text-xs text-fg-4">{{ agentLabel(connection.kind) }} · {{ methodLabel(connection.kind) }}</span>
                </div>
                <span class="block truncate text-xs" :class="connection.note?.trim() ? 'text-fg-3' : 'text-fg-5'">{{ noteText(connection) }}</span>
              </div>
              <div class="leading-snug">
                <span
                  class="flex items-center gap-[7px] font-medium"
                  :class="lastUsedLabel(connection.lastUsedAt).used ? 'text-ok' : 'text-warn'"
                >
                  <span class="size-[7px] rounded-[4px]" :class="lastUsedLabel(connection.lastUsedAt).used ? 'bg-ok' : 'bg-warn-fill'" />
                  {{ lastUsedLabel(connection.lastUsedAt).text }}
                </span>
                <span class="block text-xs text-fg-4">Added {{ addedOn(connection.createdAt) }}</span>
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
          <div v-if="!loading && visible.length === 0" class="flex flex-col gap-0.5 border-b border-subtle py-6 md:border-t md:border-b-0 md:py-7">
            <span class="font-medium">{{ emptyLabel }}</span>
            <span class="text-[13px] text-fg-4 md:text-xs">Add one with New connection.</span>
          </div>
          <div v-if="!loading" class="hidden border-t border-subtle md:block" />
        </div>
        <p class="text-[13px] text-pretty text-fg-4 md:text-xs">
          If an agent stops picking up notes, reconnect it. Claude and Grok sign in again; Codex gets a new key.
        </p>
      </div>
    </div>
    <div class="shrink-0 border-t border-subtle px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] md:hidden">
      <button type="button" class="settings-new is-block flex h-12 w-full items-center justify-center gap-2 text-[15px] font-semibold" @click="emit('new')">
        <UIcon name="i-lucide-plus" class="size-[17px]" />
        New connection
      </button>
    </div>

    <UDrawer
      v-model:open="menuOpen"
      :title="menu?.name ?? 'Connection'"
      :ui="{
        content: 'bg-subtle text-fg',
        title: 'text-fg',
        container: 'gap-1 px-4 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))]',
        header: 'min-h-0 px-1 pb-2',
        body: 'p-0',
      }"
    >
      <template #title>
        <span class="flex min-w-0 items-center gap-3">
          <span v-if="menu" class="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-raised shadow-[inset_0_0_0_1px_var(--av-line-strong)]">
            <AgentMark :kind="menu.kind" size="row" />
          </span>
          <span class="min-w-0 leading-snug">
            <span class="block truncate text-[17px] font-semibold">{{ menu?.name }}</span>
            <span class="block truncate text-[13px] font-normal text-fg-4">{{ menuDetail }}</span>
          </span>
        </span>
      </template>
      <template #body>
        <div v-if="menu" class="flex flex-col">
          <button type="button" class="flex min-h-[52px] items-center gap-3.5 border-t border-line px-1 text-left" @click="run('instructions')">
            <UIcon name="i-lucide-list-ordered" class="size-[18px] text-fg-3" />
            <span class="flex-1 font-medium">Instructions</span>
            <UIcon name="i-lucide-chevron-right" class="size-4 text-fg-5" />
          </button>
          <button type="button" class="flex min-h-[52px] items-center gap-3.5 border-t border-line px-1 text-left" @click="run('reconnect')">
            <UIcon name="i-lucide-refresh-cw" class="size-[18px] text-fg-3" />
            <span class="flex-1 font-medium">Reconnect</span>
            <UIcon name="i-lucide-chevron-right" class="size-4 text-fg-5" />
          </button>
          <button type="button" class="flex min-h-[52px] items-center gap-3.5 border-t border-line px-1 text-left" @click="run('edit')">
            <UIcon name="i-lucide-pencil" class="size-[18px] text-fg-3" />
            <span class="flex-1 font-medium">Edit name and note</span>
            <UIcon name="i-lucide-chevron-right" class="size-4 text-fg-5" />
          </button>
          <button type="button" class="flex min-h-[52px] items-center gap-3.5 border-t border-line px-1 text-left" @click="run('revoke')">
            <UIcon name="i-lucide-trash-2" class="size-[18px] text-bad" />
            <span class="flex-1 font-medium text-bad">Revoke</span>
          </button>
        </div>
      </template>
    </UDrawer>
  </div>
</template>

<style>
button.settings-new {
  border: 0;
  border-radius: 8px !important;
  background: var(--av-fg);
  color: var(--av-page);
}

button.settings-new.is-block {
  border-radius: 14px !important;
}

button.settings-new:hover {
  background: var(--av-fg-max);
}

button.settings-row {
  border: 0;
  border-radius: 8px !important;
  background: var(--av-line);
  color: var(--av-fg);
}

button.settings-row:hover {
  background: var(--av-line-2);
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
  color: var(--av-fg-3);
}

button.settings-icon:hover {
  background: var(--av-hairline);
  color: var(--av-fg);
}

button.settings-icon-danger:hover {
  color: var(--av-bad);
}
</style>
