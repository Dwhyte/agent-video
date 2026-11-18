<script setup lang="ts">
import { aspectLabel, mediaKindLabel, type PlayerVersion } from "~/features/review/player";
import { formatBytes, relativeUpdated } from "~/features/review/projectPage";
import { formatTimestamp } from "~/lib/mediaPreview";

/** Info tab: the playing version's file facts, label over value. */
const props = defineProps<{
  version: PlayerVersion;
  projectName: string;
  /** Phone sheet (10d): label left, value right, then Copy for agent and Download. */
  phone?: boolean;
}>();

const emit = defineEmits<{ copy: []; download: [] }>();

const phoneRows = computed(() => {
  const version = props.version;
  const source = version.isOriginal ? "Your upload" : version.madeBy ? `From ${version.madeBy.name}` : "Uploaded";

  return [
    { label: "Version", value: version.isOriginal ? `${version.label} · Original` : version.madeBy ? `${version.label} · From ${version.madeBy.name}` : version.label },
    { label: "Duration", value: version.durationSeconds ? formatTimestamp(version.durationSeconds) : "—" },
    { label: "Size", value: formatBytes(version.sizeBytes) },
    { label: "Source", value: `${source} · ${relativeUpdated(version.createdAt)}` },
    { label: "Project", value: props.projectName },
  ];
});
const phoneButton = "flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[var(--av-rv-btn)] text-[15px] font-medium text-fg active:bg-[var(--av-rv-press)]";

const file = computed(() => [
  { label: "Version", value: props.version.madeBy ? `${props.version.label} · ${props.version.madeBy.name}` : props.version.label },
  { label: "Project", value: props.projectName },
  { label: "Kind", value: mediaKindLabel(props.version.mediaType) },
  { label: "Size", value: formatBytes(props.version.sizeBytes) },
]);

const media = computed(() =>
  [
    { label: "Dimensions", value: props.version.width && props.version.height ? `${props.version.width} × ${props.version.height}` : null },
    { label: "Aspect ratio", value: aspectLabel(props.version.width, props.version.height) },
    { label: "Duration", value: props.version.durationSeconds ? formatTimestamp(props.version.durationSeconds) : null },
    { label: "Made by", value: props.version.madeBy?.name ?? "Uploaded" },
  ].filter((row): row is { label: string; value: string } => row.value !== null),
);
</script>

<template>
  <div v-if="phone" class="thread-scroll flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-5 pt-4 pb-7 text-[15px]">
    <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3.5">
      <template v-for="row in phoneRows" :key="row.label">
        <dt class="text-[#8a8a8a]">{{ row.label }}</dt>
        <dd class="truncate text-right text-fg">{{ row.value }}</dd>
      </template>
    </dl>
    <button type="button" :class="phoneButton" @click="emit('copy')">
      <UIcon name="i-lucide-clipboard-copy" class="size-[17px]" />
      Copy for agent
    </button>
    <button type="button" :class="phoneButton" @click="emit('download')">
      <UIcon name="i-lucide-download" class="size-[17px]" />
      {{ version.isOriginal ? "Download original" : `Download ${version.label}` }}
    </button>
  </div>
  <div v-else class="thread-scroll min-h-0 flex-1 overflow-y-auto px-5 pt-5 pb-6">
    <dl class="flex flex-col gap-3.5">
      <div v-for="row in file" :key="row.label" class="flex flex-col gap-0.5">
        <dt class="text-xs text-fg-4">{{ row.label }}</dt>
        <dd class="truncate text-sm text-fg">{{ row.value }}</dd>
      </div>
    </dl>
    <div class="my-4 h-px bg-hairline" />
    <dl class="flex flex-col gap-3.5">
      <div v-for="row in media" :key="row.label" class="flex flex-col gap-0.5">
        <dt class="text-xs text-fg-4">{{ row.label }}</dt>
        <dd class="truncate text-sm text-fg">{{ row.value }}</dd>
      </div>
    </dl>
    <button
      type="button"
      class="mt-5 flex h-8 items-center gap-2 rounded-chrome bg-subtle px-3 text-[13px] font-medium text-fg transition-colors hover:bg-line"
      @click="emit('copy')"
    >
      <UIcon name="i-lucide-clipboard-copy" class="size-4" />
      Copy for agent
    </button>
  </div>
</template>
