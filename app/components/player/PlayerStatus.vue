<script setup lang="ts">
import PlayerSpinner from "~/components/player/PlayerSpinner.vue";
import { batchChip } from "~/features/review/batchStatus";
import type { ActiveRound } from "~/features/review/player";

const props = defineProps<{
  active: ActiveRound | null;
  variant: "inline" | "chip";
  /** No agent picked for this project. Shown only while nothing is in flight. */
  noAgent?: boolean;
}>();

const emit = defineEmits<{ pick: [] }>();

const chip = computed(() => batchChip(props.active?.status ?? null));

/** Desktop line: what the agent is on right now, from its own calls. */
const line = computed(() => {
  const active = props.active;

  if (!active) {
    return { text: "", state: "" };
  }

  const status = active.status;

  if (status.stage === "waiting") {
    return { text: status.pushed ? `Sending to ${active.agent.name}` : `Waiting for ${active.agent.name}`, state: "" };
  }

  if (status.stage === "failed") {
    return { text: `Couldn't reach ${active.agent.name}`, state: "" };
  }

  if (status.upload === "active") {
    return { text: `Upload ${active.targetLabel}`, state: "Uploading" };
  }

  if (status.current) {
    return { text: status.current.text, state: "Checking" };
  }

  if (status.notesDone === status.notesTotal) {
    return { text: `Upload ${active.targetLabel}`, state: "" };
  }

  return { text: `${status.notesDone} of ${status.notesTotal} notes`, state: "" };
});
</script>

<template>
  <template v-if="active && chip">
    <div
      v-if="variant === 'inline'"
      role="status"
      class="flex min-w-0 items-center gap-2.5 text-xs"
    >
      <PlayerSpinner v-if="chip.tone === 'working'" :size="13" />
      <span v-else class="size-[7px] shrink-0 rounded-full" :class="chip.tone === 'failed' ? 'bg-bad' : 'bg-fg-4'" />
      <span class="font-semibold">{{ active.targetLabel }}</span>
      <span class="min-w-0 truncate text-fg-3">{{ line.text }}</span>
      <span v-if="line.state" class="shrink-0 text-warn">{{ line.state }}</span>
      <span v-if="chip.tone === 'working'" class="relative h-0.5 w-16 shrink-0 rounded-[1px] bg-hairline">
        <span class="absolute inset-y-0 left-0 rounded-[1px] bg-warn-fill transition-[width] duration-500" :style="{ width: `${active.status.progress * 100}%` }" />
      </span>
    </div>
    <div
      v-else
      role="status"
      class="flex h-[26px] shrink-0 items-center gap-[7px] rounded-full bg-well pr-2.5 pl-2 text-xs"
    >
      <PlayerSpinner v-if="chip.tone === 'working'" />
      <span v-else class="size-[7px] rounded-full" :class="chip.tone === 'failed' ? 'bg-bad' : 'bg-fg-4'" />
      <span class="font-semibold">{{ active.targetLabel }}</span>
      <span class="tabular-nums" :class="chip.tone === 'working' ? 'text-warn' : chip.tone === 'failed' ? 'text-bad' : 'text-fg-3'">{{ chip.text }}</span>
    </div>
  </template>
  <button
    v-else-if="noAgent"
    type="button"
    class="flex shrink-0 items-center gap-[7px] text-xs"
    :class="variant === 'chip' ? 'h-[26px] rounded-full bg-well pr-2.5 pl-2' : 'h-7 rounded-chrome px-2 text-fg-3 hover:bg-well hover:text-fg'"
    @click="emit('pick')"
  >
    <span class="size-[7px] rounded-full bg-warn-fill" />
    No agent
  </button>
</template>
