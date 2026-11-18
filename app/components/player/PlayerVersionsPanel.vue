<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";
import PlayerVersionRow from "~/components/player/PlayerVersionRow.vue";
import type { PlayerVersion } from "~/features/review/player";
import { menuDangerItem, menuUi } from "~/lib/menuUi";

/** Versions tab: every version, newest first, each with its own ⋯ menu. */
defineProps<{
  versions: PlayerVersion[];
  playingId: string | null;
}>();

const emit = defineEmits<{
  play: [takeId: string];
  download: [version: PlayerVersion];
  share: [version: PlayerVersion];
  remove: [version: PlayerVersion];
}>();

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
  <div class="thread-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3">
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
