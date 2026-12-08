<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";
import PlayerVersionRow from "~/components/player/PlayerVersionRow.vue";
import { fileExtension, type PlayerVersion } from "~/features/review/player";
import { menuDangerItem, menuUi } from "~/lib/menuUi";

/** Desktop header over the video: back, Name · V2 ⌄, then Download, ⋮ and ✕. Both ends go Home. */
const props = defineProps<{
  projectName: string;
  homeTo: string;
  versions: PlayerVersion[];
  playing: PlayerVersion | null;
  /** The side panel is hidden: show the notes button that brings it back. */
  panelHidden: boolean;
  noteCount: number;
  downloading: boolean;
}>();

const emit = defineEmits<{
  play: [takeId: string];
  allVersions: [];
  showNotes: [];
  download: [];
  share: [];
  copy: [];
  info: [];
  remove: [];
  rename: [];
  removeReel: [];
}>();

const versionsOpen = ref(false);

function pick(takeId: string): void {
  versionsOpen.value = false;
  emit("play", takeId);
}

function openAll(): void {
  versionsOpen.value = false;
  emit("allVersions");
}

const moreItems = computed<DropdownMenuItem[][]>(() => [
  ...(props.playing
    ? [
        [
          { label: `Download ${props.playing.label}`, icon: "i-lucide-download", onSelect: () => emit("download") },
          { label: "Copy share link", icon: "i-lucide-link", onSelect: () => emit("share") },
          { label: "Copy for agent", icon: "i-lucide-clipboard-copy", onSelect: () => emit("copy") },
          { label: "See info", icon: "i-lucide-info", onSelect: () => emit("info") },
        ],
      ]
    : []),
  [{ label: "Rename reel", icon: "i-lucide-pencil", onSelect: () => emit("rename") }],
  [
    ...(props.playing && !props.playing.isOriginal
      ? [
          {
            label: `Delete ${props.playing.label}`,
            icon: "i-lucide-trash-2",
            class: menuDangerItem,
            ui: { itemLeadingIcon: "text-[#dc2626]" },
            onSelect: () => emit("remove"),
          },
        ]
      : []),
    {
      label: "Delete reel",
      icon: "i-lucide-trash-2",
      class: menuDangerItem,
      ui: { itemLeadingIcon: "text-[#dc2626]" },
      onSelect: () => emit("removeReel"),
    },
  ],
]);

const square =
  "flex size-[34px] shrink-0 items-center justify-center rounded-chrome bg-raised text-fg outline-none transition-colors hover:bg-subtle focus-visible:ring-2 focus-visible:ring-[#0011ff]/40 data-[state=open]:bg-subtle";
</script>

<template>
  <header class="flex h-[68px] shrink-0 items-center gap-2 ps-4 pe-4">
    <NuxtLink
      :to="homeTo"
      aria-label="Back to reels"
      class="flex size-[34px] shrink-0 items-center justify-center rounded-chrome text-fg no-underline transition-colors hover:bg-raised"
    >
      <UIcon name="i-lucide-arrow-left" class="size-[18px]" />
    </NuxtLink>
    <nav aria-label="Breadcrumb" class="flex min-w-0 items-center gap-1.5 text-[13px]">
      <UPopover v-model:open="versionsOpen" :content="{ align: 'start', sideOffset: 6 }" :ui="{ content: menuUi.content + ' w-[290px] p-1.5' }">
        <button
          type="button"
          class="flex h-[30px] min-w-0 items-center gap-1 rounded-chrome px-2 outline-none transition-colors hover:bg-raised focus-visible:ring-2 focus-visible:ring-[#0011ff]/40 data-[state=open]:bg-subtle"
          :aria-label="`${projectName}, ${playing?.label ?? ''}. Switch version`"
        >
          <span class="truncate font-semibold text-fg">{{ projectName }}</span>
          <span class="shrink-0 text-fg-4">· {{ playing?.label ?? "Original" }}</span>
          <UIcon name="i-lucide-chevron-down" class="size-3.5 shrink-0 text-fg-4" />
        </button>
        <template #content>
          <div class="flex flex-col" role="listbox" aria-label="Versions">
            <button
              v-for="version in versions"
              :key="version.id"
              type="button"
              role="option"
              :aria-selected="version.id === playing?.id"
              class="flex items-center gap-2 rounded-chrome px-2 py-1.5 text-left outline-none transition-colors hover:bg-subtle focus-visible:bg-subtle"
              :class="version.id === playing?.id ? 'bg-subtle' : ''"
              @click="pick(version.id)"
            >
              <PlayerVersionRow :version="version" :playing="false" />
              <UIcon v-if="version.id === playing?.id" name="i-lucide-check" class="size-4 shrink-0 text-fg" />
            </button>
            <div class="my-1 -mx-1.5 h-px bg-hairline" />
            <button
              type="button"
              class="flex h-9 items-center gap-2.5 rounded-chrome px-2 text-left text-[13px] text-fg-2 outline-none transition-colors hover:bg-subtle hover:text-fg focus-visible:bg-subtle"
              @click="openAll"
            >
              <UIcon name="i-lucide-layers" class="size-4 text-fg-3" />
              All versions
            </button>
          </div>
        </template>
      </UPopover>
    </nav>

    <div class="flex-1" />

    <button
      v-if="panelHidden"
      type="button"
      class="flex h-[34px] shrink-0 items-center gap-1.5 rounded-chrome bg-raised px-2.5 text-[13px] font-semibold text-fg transition-colors hover:bg-subtle"
      :aria-label="`Show notes (${noteCount})`"
      @click="emit('showNotes')"
    >
      <UIcon name="i-lucide-message-square" class="size-4" />
      {{ noteCount }}
    </button>
    <UButton
      v-if="playing"
      type="button"
      color="primary"
      variant="solid"
      icon="i-lucide-download"
      :loading="downloading"
      class="h-[34px] shrink-0 gap-1.5 rounded-chrome px-3 text-[13px] font-semibold"
      :ui="{ leadingIcon: 'size-4' }"
      @click="emit('download')"
    >
      Download {{ fileExtension(playing) }}
    </UButton>
    <UDropdownMenu :items="moreItems" :content="{ align: 'end', sideOffset: 6 }" :ui="menuUi">
      <button type="button" :class="square" aria-label="More">
        <UIcon name="i-lucide-ellipsis-vertical" class="size-4" />
      </button>
    </UDropdownMenu>
    <NuxtLink :to="homeTo" :class="[square, 'no-underline']" aria-label="Close">
      <UIcon name="i-lucide-x" class="size-4" />
    </NuxtLink>
  </header>
</template>
