<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";

export type PlayerPanelTab = "notes" | "versions" | "agent" | "assets" | "info";

/** Panel top bar: › hides the panel; tabs sit on the right. The agent tab is named after the agent. */
defineProps<{
  noteCount: number;
  agent: { name: string; kind: string } | null;
}>();

const tab = defineModel<PlayerPanelTab>("tab", { required: true });
const emit = defineEmits<{ hide: [] }>();

// A narrow panel scrolls the tabs sideways, fading at the edge with more to see.
const row = ref<HTMLElement | null>(null);
const fade = useScrollFade(row);

watch(tab, () => {
  nextTick(() => row.value?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }));
});

const base =
  "flex h-[30px] shrink-0 items-center gap-1.5 rounded-chrome px-2.5 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#0011ff]/40";
</script>

<template>
  <!-- Same height as the header over the video (PlayerHeader, 68px), so both rows of buttons share a centre line. -->
  <div class="flex h-[68px] shrink-0 items-center gap-2 border-b border-hairline ps-3 pe-3">
    <button
      type="button"
      aria-label="Hide panel"
      class="flex size-[30px] shrink-0 items-center justify-center rounded-chrome text-fg transition-colors hover:bg-raised"
      @click="emit('hide')"
    >
      <UIcon name="i-lucide-chevron-right" class="size-[18px]" />
    </button>
    <div class="flex-1" />
    <div
      ref="row"
      role="tablist"
      aria-label="Panel"
      class="flex min-w-0 items-center gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      :style="fade.style.value"
    >
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'notes'"
        :class="[base, tab === 'notes' ? 'bg-subtle text-fg' : 'text-fg-3 hover:text-fg']"
        @click="tab = 'notes'"
      >
        Notes
        <span
          v-if="noteCount > 0"
          class="flex h-4 min-w-4 items-center justify-center rounded-[5px] bg-fg px-1 text-[11px] leading-none font-semibold text-page tabular-nums"
        >
          {{ noteCount }}
        </span>
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'versions'"
        :class="[base, tab === 'versions' ? 'bg-subtle text-fg' : 'text-fg-3 hover:text-fg']"
        @click="tab = 'versions'"
      >
        Versions
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'agent'"
        :class="[base, tab === 'agent' ? 'bg-subtle text-fg' : 'text-fg-3 hover:text-fg']"
        @click="tab = 'agent'"
      >
        <AgentMark v-if="agent" :kind="agent.kind" size="tile" class="!size-[15px]" />
        <UIcon v-else name="i-lucide-bot" class="size-[15px]" />
        <span class="max-w-[110px] truncate">{{ agent?.name ?? "Agent" }}</span>
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'assets'"
        :class="[base, tab === 'assets' ? 'bg-subtle text-fg' : 'text-fg-3 hover:text-fg']"
        @click="tab = 'assets'"
      >
        Assets
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'info'"
        :class="[base, tab === 'info' ? 'bg-subtle text-fg' : 'text-fg-3 hover:text-fg']"
        @click="tab = 'info'"
      >
        Info
      </button>
    </div>
  </div>
</template>
