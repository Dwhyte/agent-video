<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import { connectionPlatform } from "~/features/review/projectPage";

/**
 * The agent tab: who gets the notes and when they go. Replaces the Pick agent modal on desktop.
 * "When to send" is the same setting as the composer's layers menu.
 */
const props = defineProps<{
  connections: { id: string; name: string; kind: string }[];
  selectedId: string | null;
  sendMode: "batch" | "immediate";
  picking: string | null;
  connectionsTo: string;
  /** Phone sheet (10d): 60px rows, 36px wells, SEND NOTES TO / WHEN TO SEND labels. */
  phone?: boolean;
}>();

const emit = defineEmits<{
  choose: [connectionId: string];
  mode: [mode: "batch" | "immediate"];
}>();

function pickup(kind: string): string {
  // Only the Grok bot gets notes pushed to it; the rest read the handoff you paste.
  return kind === "grok_bot" ? "picks up on its own" : "you paste a handoff";
}

function phoneSub(connection: { name: string; kind: string }): string {
  return connection.kind === "grok_bot" ? "Picks up notes on its own" : `You paste a handoff in ${connection.name}`;
}

const phoneModes = [
  { id: "batch" as const, label: "Batch notes", sub: "Collect them, send together", icon: "i-lucide-layers" },
  { id: "immediate" as const, label: "Send right away", sub: "Each note goes on its own", icon: "i-lucide-zap" },
];
const phoneRow = "flex min-h-[60px] w-full items-center gap-3 rounded-chrome-menu p-2 text-left text-fg outline-none disabled:opacity-60";
const phoneLabel = "px-2 text-xs font-semibold tracking-[0.04em] text-[#8a8a8a] uppercase";

const modes = [
  { id: "batch" as const, label: "Batch notes", sub: "Send them together", icon: "i-lucide-layers" },
  { id: "immediate" as const, label: "Send right away", sub: "Each note goes on its own", icon: "i-lucide-zap" },
];

const row =
  "flex min-h-[50px] w-full items-center gap-3 rounded-chrome-menu px-2 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#0011ff]/40 disabled:opacity-60";
const label = "px-2 pb-1.5 text-[11px] font-semibold tracking-[0.06em] text-fg-4 uppercase";

function choose(id: string): void {
  if (id !== props.selectedId) {
    emit("choose", id);
  }
}
</script>

<template>
  <div v-if="phone" class="thread-scroll flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 pt-3.5 pb-7 text-[15px]">
    <h3 :class="phoneLabel">Send notes to</h3>
    <button
      v-for="connection in connections"
      :key="connection.id"
      type="button"
      :class="[phoneRow, connection.id === selectedId ? 'bg-[var(--av-rv-sel)]' : '']"
      :disabled="picking !== null"
      :aria-pressed="connection.id === selectedId"
      @click="choose(connection.id)"
    >
      <span class="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--av-rv-btn)]">
        <AgentMark :kind="connection.kind" size="tile" class="!size-5" />
      </span>
      <span class="flex min-w-0 flex-1 flex-col leading-[1.35]">
        <span class="truncate font-semibold">{{ connection.name }}</span>
        <span class="truncate text-[13px] text-[#8a8a8a]">{{ phoneSub(connection) }}</span>
      </span>
      <UIcon v-if="picking === connection.id" name="i-lucide-loader-circle" class="size-[18px] shrink-0 animate-spin text-fg-3" />
      <UIcon v-else name="i-lucide-check" class="size-[18px] w-5 shrink-0" :class="connection.id === selectedId ? 'opacity-100' : 'opacity-0'" />
    </button>
    <p v-if="connections.length === 0" class="px-2 py-1 text-[13px] text-fg-3">No agents connected yet.</p>
    <NuxtLink :to="connectionsTo" class="flex min-h-11 items-center gap-2 rounded-chrome-menu px-2 text-sm text-fg-3 no-underline">
      <UIcon name="i-lucide-plus" class="size-4" />
      {{ connections.length ? "Connect another agent" : "Connect an agent" }}
    </NuxtLink>
    <h3 :class="[phoneLabel, 'pt-3.5']">When to send</h3>
    <button
      v-for="mode in phoneModes"
      :key="mode.id"
      type="button"
      :class="[phoneRow, mode.id === sendMode ? 'bg-[var(--av-rv-sel)]' : '']"
      :aria-pressed="mode.id === sendMode"
      @click="mode.id !== sendMode && emit('mode', mode.id)"
    >
      <span class="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--av-rv-btn)] text-fg-3">
        <UIcon :name="mode.icon" class="size-[18px]" />
      </span>
      <span class="flex min-w-0 flex-1 flex-col leading-[1.35]">
        <span class="truncate font-semibold">{{ mode.label }}</span>
        <span class="truncate text-[13px] text-[#8a8a8a]">{{ mode.sub }}</span>
      </span>
      <UIcon name="i-lucide-check" class="size-[18px] w-5 shrink-0" :class="mode.id === sendMode ? 'opacity-100' : 'opacity-0'" />
    </button>
  </div>
  <div v-else class="thread-scroll min-h-0 flex-1 overflow-y-auto px-3 pt-5 pb-4">
    <section class="flex flex-col">
      <h3 :class="label">Send notes to</h3>
      <button
        v-for="connection in connections"
        :key="connection.id"
        type="button"
        :class="[row, connection.id === selectedId ? 'bg-subtle' : 'hover:bg-raised']"
        :disabled="picking !== null"
        :aria-pressed="connection.id === selectedId"
        @click="choose(connection.id)"
      >
        <span class="flex size-8 shrink-0 items-center justify-center rounded-chrome bg-[#f0f0f0] shadow-[inset_0_0_0_1px_var(--av-hairline)]">
          <AgentMark :kind="connection.kind" size="well" surface="light" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col leading-[1.35]">
          <span class="truncate text-[13px] font-semibold text-fg">{{ connection.name }}</span>
          <span class="truncate text-xs text-fg-4">{{ connectionPlatform(connection.kind) }} · Connected · {{ pickup(connection.kind) }}</span>
        </span>
        <UIcon v-if="picking === connection.id" name="i-lucide-loader-circle" class="size-4 shrink-0 animate-spin text-fg-3" />
        <UIcon v-else-if="connection.id === selectedId" name="i-lucide-check" class="size-4 shrink-0 text-fg" />
      </button>
      <p v-if="connections.length === 0" class="px-2 py-1 text-[13px] text-fg-3">No agents connected yet.</p>
      <NuxtLink
        :to="connectionsTo"
        class="mt-1 flex h-9 items-center gap-2 rounded-chrome-menu px-2 text-[13px] text-fg-3 no-underline transition-colors hover:bg-raised hover:text-fg"
      >
        <UIcon name="i-lucide-plus" class="size-4" />
        {{ connections.length ? "Connect another agent" : "Connect an agent" }}
      </NuxtLink>
    </section>

    <section class="mt-6 flex flex-col">
      <h3 :class="label">When to send</h3>
      <button
        v-for="mode in modes"
        :key="mode.id"
        type="button"
        :class="[row, mode.id === sendMode ? 'bg-subtle' : 'hover:bg-raised']"
        :aria-pressed="mode.id === sendMode"
        @click="mode.id !== sendMode && emit('mode', mode.id)"
      >
        <span class="flex size-8 shrink-0 items-center justify-center rounded-chrome bg-well text-fg-3">
          <UIcon :name="mode.icon" class="size-4" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col leading-[1.35]">
          <span class="truncate text-[13px] font-semibold text-fg">{{ mode.label }}</span>
          <span class="truncate text-xs text-fg-4">{{ mode.sub }}</span>
        </span>
        <UIcon v-if="mode.id === sendMode" name="i-lucide-check" class="size-4 shrink-0 text-fg" />
      </button>
    </section>
  </div>
</template>
