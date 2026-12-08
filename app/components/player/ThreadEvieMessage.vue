<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import type { EvieChoice } from "~/features/review/evie";

/** One of Evie's setup lines in Notes: avatar, Evie, Done / Waiting, the line, then any choices. */
defineProps<{
  status: "done" | "waiting";
  text: string;
  choices?: EvieChoice[];
  connect?: boolean;
  connectionsTo: string;
  /** The connection being saved, while a choice is in flight. */
  picking: string | null;
  action?: { id: string; label: string };
}>();

const emit = defineEmits<{ choose: [connectionId: string]; action: [id: string] }>();
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div class="flex items-center gap-2">
      <span class="evie-mark flex size-5 shrink-0 items-center justify-center rounded-[5px]" aria-hidden="true">
        <UIcon name="i-lucide-play" class="size-2.5 text-white [&_path]:fill-current" />
      </span>
      <span class="text-[13px] font-semibold text-fg">Evie</span>
      <span class="flex items-center gap-1 text-xs text-fg-4">
        <template v-if="status === 'done'">
          <UIcon name="i-lucide-check" class="size-3" />
          Done
        </template>
        <template v-else>
          <UIcon name="i-lucide-loader-circle" class="size-3 motion-safe:animate-[spin_1.6s_linear_infinite]" />
          Waiting
        </template>
      </span>
      <button
        v-if="action"
        type="button"
        class="ms-auto h-6 rounded-chrome-xs px-2 text-xs font-medium text-fg-3 transition-colors hover:bg-raised hover:text-fg"
        @click="emit('action', action.id)"
      >
        {{ action.label }}
      </button>
    </div>

    <p class="ps-7 text-sm leading-[1.5] text-pretty text-fg-3">{{ text }}</p>

    <div v-if="choices?.length" class="flex flex-wrap gap-1 ps-[22px] pt-1" role="group" aria-label="Who should cut it">
      <button
        v-for="choice in choices"
        :key="choice.id"
        type="button"
        class="flex h-8 items-center gap-2 rounded-chrome px-2 text-[13px] font-medium text-fg-2 outline-none transition-colors hover:bg-raised hover:text-fg focus-visible:ring-2 focus-visible:ring-link/40 disabled:opacity-50"
        :disabled="picking !== null"
        @click="emit('choose', choice.id)"
      >
        <UIcon v-if="picking === choice.id" name="i-lucide-loader-circle" class="size-4 motion-safe:animate-spin" />
        <AgentMark v-else :kind="choice.kind" size="tile" class="!size-4" />
        {{ choice.name }}
      </button>
    </div>

    <NuxtLink
      v-else-if="connect"
      :to="connectionsTo"
      class="ms-7 mt-1 flex h-8 items-center gap-1.5 self-start rounded-chrome bg-subtle px-2.5 text-[13px] font-medium text-fg no-underline transition-colors hover:bg-line"
    >
      <UIcon name="i-lucide-plug" class="size-3.5" />
      Connect an agent
    </NuxtLink>
  </div>
</template>

<style scoped>
.evie-mark {
  background: color-mix(in srgb, var(--av-link) 45%, var(--av-line-strong));
}
</style>
