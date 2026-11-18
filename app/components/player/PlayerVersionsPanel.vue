<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";
import PlayerVersionRow from "~/components/player/PlayerVersionRow.vue";
import type { PlayerVersion } from "~/features/review/player";
import { relativeUpdated } from "~/features/review/projectPage";
import { menuDangerItem, menuUi } from "~/lib/menuUi";

/** Versions tab: every version, newest first, each with its own ⋯ menu. */
defineProps<{
  versions: PlayerVersion[];
  playingId: string | null;
  /** Phone sheet (10d): 72px rows, 36px thumbnails, 15px type. */
  phone?: boolean;
}>();

const emit = defineEmits<{
  play: [takeId: string];
  download: [version: PlayerVersion];
  share: [version: PlayerVersion];
  remove: [version: PlayerVersion];
}>();

function name(version: PlayerVersion): string {
  if (version.isOriginal) {
    return "Original";
  }

  return version.madeBy ? `From ${version.madeBy.name}` : "";
}

function source(version: PlayerVersion): string {
  return `${version.isOriginal ? "Your upload" : version.madeBy ? `From ${version.madeBy.name}` : "Uploaded"} · ${relativeUpdated(version.createdAt)}`;
}

function items(version: PlayerVersion): DropdownMenuItem[][] {
  return [
    [
      { label: `Play ${version.label}`, icon: "i-lucide-play", onSelect: () => emit("play", version.id) },
      { label: `Download ${version.label}`, icon: "i-lucide-download", onSelect: () => emit("download", version) },
      { label: "Copy share link", icon: "i-lucide-link", onSelect: () => emit("share", version) },
    ],
    [
      {
        label: "Delete",
        icon: "i-lucide-trash-2",
        class: menuDangerItem,
        ui: { itemLeadingIcon: "text-[#dc2626]" },
        onSelect: () => emit("remove", version),
      },
    ],
  ];
}
</script>

<template>
  <div v-if="phone" class="thread-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pt-2 pb-7">
    <div
      v-for="version in versions"
      :key="version.id"
      class="flex items-center gap-1 rounded-chrome-menu"
      :class="version.id === playingId ? 'bg-[var(--av-rv-sel)]' : ''"
    >
      <button type="button" class="flex min-h-[72px] min-w-0 flex-1 items-center gap-3 rounded-chrome-menu p-2 text-left text-fg" @click="emit('play', version.id)">
        <span
          class="relative w-9 shrink-0 overflow-hidden rounded-chrome-xs bg-[var(--av-rv-btn)] aspect-[9/16]"
          :class="version.id === playingId ? 'shadow-[0_0_0_2px_var(--av-fg)]' : ''"
        >
          <img v-if="version.coverUrl" :src="version.coverUrl" alt="" class="absolute inset-0 size-full object-cover" draggable="false" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col gap-0.5 leading-[1.35]">
          <span class="flex min-w-0 items-center gap-1.5">
            <span class="text-sm font-semibold">{{ version.label }}</span>
            <span class="truncate text-sm text-[#8a8a8a]">{{ name(version) }}</span>
            <span
              v-if="version.isLatest && !version.isOriginal"
              class="flex h-[18px] shrink-0 items-center rounded-[5px] bg-[#e7f6ec] px-1.5 text-[11px] font-semibold text-[#15803d]"
            >
              Latest
            </span>
          </span>
          <span class="flex items-center gap-1.5 text-xs whitespace-nowrap text-[#8a8a8a]">
            <span v-if="version.id === playingId" class="flex items-center gap-1 font-semibold text-fg">
              <UIcon name="i-lucide-play" class="size-2.5" />Playing ·
            </span>
            <span class="truncate">{{ source(version) }}</span>
          </span>
        </span>
      </button>
      <UDropdownMenu :items="items(version)" :content="{ align: 'end', sideOffset: 4 }" :ui="menuUi">
        <button type="button" :aria-label="`${version.label} options`" class="group/menu mr-1 flex size-11 shrink-0 items-center justify-center">
          <span class="flex size-8 items-center justify-center rounded-[9px] text-fg-3 group-active/menu:bg-hairline group-data-[state=open]/menu:bg-hairline">
            <UIcon name="i-lucide-ellipsis" class="size-[18px]" />
          </span>
        </button>
      </UDropdownMenu>
    </div>
  </div>
  <div v-else class="thread-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3">
    <div class="flex flex-col gap-0.5">
      <div
        v-for="version in versions"
        :key="version.id"
        class="group flex items-center gap-1 rounded-chrome-menu pe-1.5 transition-colors"
        :class="version.id === playingId ? 'bg-subtle' : 'hover:bg-raised'"
      >
        <button type="button" class="flex min-w-0 flex-1 items-center py-2 ps-2 text-left outline-none" @click="emit('play', version.id)">
          <PlayerVersionRow :version="version" :playing="version.id === playingId" show-playing size="panel" />
        </button>
        <UDropdownMenu :items="items(version)" :content="{ align: 'end', sideOffset: 4 }" :ui="menuUi">
          <button
            type="button"
            :aria-label="`${version.label} options`"
            class="flex size-8 shrink-0 items-center justify-center rounded-chrome text-fg-4 transition-colors hover:bg-line hover:text-fg data-[state=open]:bg-line data-[state=open]:text-fg"
          >
            <UIcon name="i-lucide-ellipsis" class="size-4" />
          </button>
        </UDropdownMenu>
      </div>
    </div>
  </div>
</template>
