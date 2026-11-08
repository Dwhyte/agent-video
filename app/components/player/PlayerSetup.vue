<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import type { QueuedNote } from "~/features/review/player";
import { connectionPlatform } from "~/features/review/projectPage";
import { formatTimestamp } from "~/lib/mediaPreview";

/**
 * Before the first round: who gets the notes (only when no agent is picked) and how notes work.
 * Notes never need an agent. Picking one is only required to send.
 */
const props = defineProps<{
  needsAgent: boolean;
  connections: { id: string; name: string; kind: string }[];
  connectionsTo: string;
  /** "the original" or "V3": the version being reviewed. */
  onLabel: string;
  /** The version the agent will send back, e.g. "V1". */
  nextLabel: string;
  queue: QueuedNote[];
  picking: string | null;
  removing: string | null;
}>();

const emit = defineEmits<{
  pick: [connectionId: string];
  remove: [checkId: string];
  seek: [seconds: number];
}>();

const notesLabel = computed(() => {
  const count = props.queue.length;
  const takes = new Set(props.queue.map((note) => note.takeId));
  const on = takes.size === 1 ? ` on ${props.queue[0]?.versionLabel === "Original" ? "the original" : props.queue[0]?.versionLabel}` : "";

  return `${count === 1 ? "1 note" : `${count} notes`}${on}`;
});

const howItWorks = computed(() => [
  { icon: "i-lucide-map-pin", title: "Each note sticks to a moment", sub: "Or switch to Whole reel for big changes." },
  { icon: "i-lucide-send", title: "Send them in one batch", sub: "Nothing goes out until you tap send." },
  { icon: "i-lucide-film", title: `${props.nextLabel} comes back here`, sub: "With what changed at each note." },
]);
</script>

<template>
  <div class="flex flex-col gap-5 pt-1 lg:pt-0">
    <section v-if="needsAgent" class="flex flex-col gap-3">
      <div class="flex flex-col gap-0.5">
        <h2 class="text-[13px] font-semibold">Who gets your notes?</h2>
        <p class="text-xs text-[#737373]">Pick one now or after you've written them.</p>
      </div>
      <div
        v-for="connection in connections"
        :key="connection.id"
        class="flex items-center gap-3 rounded-[12px] bg-[#141414] py-2.5 pr-2.5 pl-3 shadow-[inset_0_0_0_1px_#262626]"
      >
        <span class="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[#fafafa]">
          <AgentMark :kind="connection.kind" size="well" surface="light" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col leading-[1.35]">
          <span class="truncate text-[13px] font-semibold">{{ connection.name }}</span>
          <span class="truncate text-xs text-[#737373]">{{ connectionPlatform(connection.kind) }} · Connected</span>
        </span>
        <button
          type="button"
          class="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#fafafa] px-3.5 text-xs font-semibold text-[#0a0a0a] transition-colors hover:bg-[#e5e5e5] disabled:opacity-60"
          :disabled="picking !== null"
          @click="emit('pick', connection.id)"
        >
          <UIcon v-if="picking === connection.id" name="i-lucide-loader-circle" class="size-3.5 animate-spin" />
          Use {{ connection.name }}
        </button>
      </div>
      <NuxtLink
        :to="connectionsTo"
        class="flex min-h-11 items-center gap-2 self-start text-xs text-[#a3a3a3] no-underline hover:text-[#fafafa] lg:min-h-0"
      >
        <UIcon name="i-lucide-plus" class="size-3.5" />
        {{ connections.length ? "Connect another agent" : "Connect an agent" }}
      </NuxtLink>
    </section>

    <!-- Notes written before an agent is picked stay right here. -->
    <section v-if="queue.length && needsAgent" class="flex flex-col gap-2">
      <h3 class="text-xs font-semibold text-[#a3a3a3]">{{ notesLabel }}</h3>
      <div class="flex flex-col gap-1.5">
        <div
          v-for="note in queue"
          :key="note.id"
          class="flex items-start gap-3 rounded-[10px] bg-[#1a1a1a] py-2.5 pr-1 pl-3"
        >
          <button
            type="button"
            class="w-8 shrink-0 pt-px text-left text-xs text-[#737373] tabular-nums hover:text-[#fafafa]"
            @click="emit('seek', note.timeSeconds)"
          >
            {{ formatTimestamp(note.timeSeconds) }}
          </button>
          <span class="min-w-0 flex-1 text-[13px]">{{ note.text }}</span>
          <button
            type="button"
            aria-label="Remove note"
            :disabled="removing === note.id"
            class="-my-2 flex size-9 shrink-0 items-center justify-center text-[#737373] hover:text-[#fafafa]"
            @click="emit('remove', note.id)"
          >
            <UIcon name="i-lucide-x" class="size-3" />
          </button>
        </div>
      </div>
    </section>

    <section v-else-if="!queue.length" class="flex flex-col gap-3">
      <div class="flex flex-col gap-1">
        <h2 class="text-[15px] font-semibold">Leave notes on {{ onLabel }}</h2>
        <p class="text-[13px] leading-[1.5] text-pretty text-[#a3a3a3]">
          Pause where something should change and type it. Your agent gets them all at once.
        </p>
      </div>
      <div class="flex flex-col">
        <div
          v-for="row in howItWorks"
          :key="row.title"
          class="flex gap-3 border-t border-[#1f1f1f] py-2.5"
        >
          <UIcon :name="row.icon" class="mt-0.5 size-3.5 shrink-0 text-[#737373]" />
          <span class="flex flex-col leading-[1.4]">
            <span class="text-[13px]">{{ row.title }}</span>
            <span class="text-xs text-[#737373]">{{ row.sub }}</span>
          </span>
        </div>
      </div>
    </section>
  </div>
</template>
