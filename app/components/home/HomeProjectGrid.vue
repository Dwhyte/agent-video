<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import type { AppProjectView } from "~/composables/useAppChrome";
import type { HomeStatus } from "~/features/studio/homeStatus";

export type HomeCard = {
  id: string;
  href: string;
  name: string;
  coverUrl: string | null;
  /** Latest agent version (V3), or null for the original. */
  version: string | null;
  updated: string;
  status: HomeStatus;
};

withDefaults(
  defineProps<{
    cards: HomeCard[];
    emptyLabel: string;
    view?: AppProjectView;
  }>(),
  { view: "grid" },
);

const emit = defineEmits<{
  open: [card: HomeCard];
}>();

const dotClass = { warn: "bg-warn-fill", ok: "bg-ok", bad: "bg-bad" } as const;
</script>

<template>
  <p v-if="cards.length === 0" class="pt-2 text-sm text-fg-4">
    {{ emptyLabel }}
  </p>

  <div v-else-if="view === 'list'" class="flex flex-col">
    <NuxtLink
      v-for="card in cards"
      :key="card.id"
      :to="card.href"
      class="group flex min-w-0 items-center gap-3 border-b border-hairline py-2 no-underline outline-none last:border-b-0"
      @click="emit('open', card)"
    >
      <div
        class="aspect-[9/16] w-8 shrink-0 overflow-hidden rounded-chrome-xs bg-well transition-shadow group-hover:shadow-[0_0_0_1px_#0011ff] group-focus-visible:shadow-[0_0_0_1px_#0011ff]"
      >
        <img v-if="card.coverUrl" :src="card.coverUrl" alt="" class="size-full object-cover" draggable="false" />
      </div>
      <span class="w-[28%] min-w-0 shrink-0 truncate text-[13px] font-semibold text-fg">{{ card.name }}</span>
      <span class="flex min-w-0 flex-1 items-center gap-1.5 text-xs" :class="card.status.muted ? 'text-fg-4' : 'text-fg-3'">
        <AgentMark v-if="card.status.agentKind" :kind="card.status.agentKind" size="tile" class="!size-3" />
        <span v-else-if="card.status.dot" class="size-1.5 shrink-0 rounded-full" :class="dotClass[card.status.dot]" />
        <span class="truncate">{{ card.status.text }}</span>
      </span>
      <span class="hidden shrink-0 text-xs text-fg-4 sm:block">{{ card.updated }}</span>
    </NuxtLink>
  </div>

  <div
    v-else
    class="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-[repeat(auto-fill,minmax(176px,1fr))] sm:gap-x-[18px]"
  >
    <NuxtLink
      v-for="card in cards"
      :key="card.id"
      :to="card.href"
      class="group flex min-w-0 flex-col gap-2 no-underline outline-none"
      @click="emit('open', card)"
    >
      <div
        class="relative aspect-[9/16] overflow-hidden rounded-cover bg-well max-md:rounded-[12px]! transition-shadow duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:shadow-[0_0_24px_rgba(0,17,255,0.35)] group-focus-visible:shadow-[0_0_24px_rgba(0,17,255,0.35)]"
      >
        <img
          v-if="card.coverUrl"
          :src="card.coverUrl"
          alt=""
          class="size-full object-cover"
          draggable="false"
        />
        <span
          v-if="card.version"
          class="absolute top-2 left-2 flex h-[22px] items-center rounded-chrome-sm bg-black/65 px-[7px] text-xs font-semibold text-white backdrop-blur-[10px]"
        >
          {{ card.version }}
        </span>
        <div
          v-if="card.status.progress !== null"
          class="absolute inset-x-0 bottom-0 h-[3px] bg-black/30"
          role="progressbar"
          aria-label="Agent progress"
          :aria-valuenow="Math.round(card.status.progress * 100)"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <div
            class="h-full bg-warn-fill transition-[width] duration-500"
            :style="{ width: `${Math.max(card.status.progress, 0.04) * 100}%` }"
          />
        </div>
        <span
          class="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_transparent] transition-shadow duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:shadow-[inset_0_0_0_1px_#0011ff] group-focus-visible:shadow-[inset_0_0_0_1px_#0011ff]"
        />
      </div>
      <div class="flex min-w-0 flex-col gap-px px-0.5 leading-[1.35] md:gap-0 md:px-0 md:leading-snug">
        <span class="truncate text-sm font-semibold text-fg md:text-[13px]">{{ card.name }}</span>
        <span class="flex min-w-0 items-center gap-1.5 text-xs" :class="card.status.muted ? 'text-fg-4' : 'text-fg-3'">
          <AgentMark v-if="card.status.agentKind" :kind="card.status.agentKind" size="tile" class="!size-3" />
          <span v-else-if="card.status.dot" class="size-1.5 shrink-0 rounded-full" :class="dotClass[card.status.dot]" />
          <span class="truncate">{{ card.status.text }}</span>
        </span>
      </div>
    </NuxtLink>
  </div>
</template>
