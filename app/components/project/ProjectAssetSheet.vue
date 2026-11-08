<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import type { ProjectAssetView } from "~/features/review/projectPage";
import { formatTimestamp } from "~/lib/mediaPreview";
import { kindIcon } from "~/features/review/projectPage";

const props = defineProps<{
  asset: ProjectAssetView | null;
  agentName: string;
  agentKind: string | null;
  duration: number | null;
  cutLabel: string;
  askTo: string | null;
  canChangeMain: boolean;
  makingMain: boolean;
}>();

const open = defineModel<boolean>("open", { required: true });

const emit = defineEmits<{
  download: [];
  trash: [];
  makeMain: [];
}>();

const showMakeMain = computed(() => Boolean(props.asset && props.asset.kind === "broll" && !props.asset.isMain && props.canChangeMain));

const playing = ref(false);
const media = ref<HTMLMediaElement | null>(null);

const range = computed(() => {
  const asset = props.asset;

  if (!asset || asset.points.length === 0 || !props.duration) {
    return null;
  }

  return {
    start: Math.min(...asset.points),
    end: Math.max(...asset.points),
  };
});

const span = computed(() => {
  if (!range.value || !props.duration) {
    return "Not used yet";
  }

  const total = formatTimestamp(props.duration);
  const start = formatTimestamp(range.value.start);
  const end = formatTimestamp(range.value.end);

  return start === end ? `${start} of ${total}` : `${start}–${end} of ${total}`;
});

const bar = computed(() => {
  if (!range.value || !props.duration) {
    return null;
  }

  const left = (range.value.start / props.duration) * 100;
  const width = Math.max(3, ((range.value.end - range.value.start) / props.duration) * 100);

  return { left: `${left}%`, width: `${Math.min(width, 100 - left)}%` };
});

const askLabel = computed(() => {
  const name = props.agentName || "your agent";
  return props.asset?.used ? `Ask ${name} to change` : `Ask ${name} to use`;
});

const playable = computed(() => Boolean(props.asset && props.asset.kind !== "image" && props.asset.mediaUrl));

const modalUi = {
  overlay: "bg-black/70",
  content:
    "w-[min(760px,calc(100vw-2rem))]! max-w-none! max-h-[calc(100dvh-2rem)]! divide-y-0 gap-0 overflow-hidden rounded-[16px]! bg-[#141414]! p-0! shadow-[inset_0_0_0_1px_#2a2a2a,0_30px_80px_rgba(0,0,0,0.6)]! ring-0!",
  header: "min-h-0! items-start gap-3 border-0! p-4! sm:p-4!",
  wrapper: "min-w-0 flex-1",
  title: "truncate text-[15px]! font-semibold! text-[#fafafa]!",
  description: "mt-0.5 text-xs! text-[#737373]!",
  close: "static! top-auto! end-auto! text-[#a3a3a3] hover:bg-[#262626]",
  body: "min-h-0 flex-1 overflow-y-auto p-0! sm:p-0!",
  footer: "justify-end! gap-2 border-0! p-4! sm:p-4!",
};

function stop(): void {
  media.value?.pause();
  playing.value = false;
}

function togglePlay(): void {
  const element = media.value;

  if (!element) {
    return;
  }

  if (element.paused) {
    void element.play();
    playing.value = true;
    return;
  }

  element.pause();
  playing.value = false;
}

watch(() => props.asset?.id, stop);
watch(open, (value) => {
  if (!value) {
    stop();
  }
});
</script>

<template>
  <UModal
    v-model:open="open"
    :title="asset?.filename ?? 'Asset'"
    :description="asset?.meta"
    :close="{ color: 'neutral', variant: 'ghost', class: 'text-[#a3a3a3] hover:bg-[#262626]' }"
    :ui="modalUi"
  >
    <template #body>
      <div v-if="asset" class="flex flex-col">
        <div class="relative flex min-h-48 items-center justify-center bg-black">
          <video
            v-if="playable && asset.kind !== 'audio'"
            ref="media"
            :src="asset.mediaUrl ?? undefined"
            :poster="asset.coverUrl ?? undefined"
            class="block max-h-[min(68vh,720px)] w-full object-contain"
            playsinline
            @ended="playing = false"
          />
          <img
            v-else-if="asset.coverUrl"
            :src="asset.coverUrl"
            :alt="asset.filename"
            class="block max-h-[min(68vh,720px)] w-full object-contain"
          />
          <UIcon v-else :name="kindIcon(asset.kind)" class="size-11 text-[#3a3a3a]" />
          <button
            v-if="playable"
            type="button"
            class="absolute top-1/2 left-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]"
            :aria-label="playing ? 'Pause' : 'Play'"
            @click="togglePlay"
          >
            <UIcon :name="playing ? 'i-lucide-pause' : 'i-lucide-play'" class="size-4" />
          </button>
          <audio v-if="playable && asset.kind === 'audio'" ref="media" :src="asset.mediaUrl ?? undefined" class="hidden" @ended="playing = false" />
          <span class="absolute bottom-3 left-3 flex h-6 items-center rounded-md bg-black/65 px-2 text-xs font-semibold">{{ asset.badge }}</span>
          <span v-if="asset.isMain" class="absolute top-3 left-3 flex h-6 items-center rounded-md bg-[#fafafa] px-2 text-xs font-semibold text-[#0a0a0a]">Main video</span>
        </div>
        <div class="flex flex-col gap-2 px-4 pt-3">
          <div class="flex items-baseline gap-2">
            <span class="text-[13px] font-semibold text-[#a3a3a3]">In {{ cutLabel }}</span>
            <span class="flex-1" />
            <span class="text-[13px] tabular-nums" :class="asset.used ? 'text-[#fafafa]' : 'text-[#737373]'">{{ span }}</span>
          </div>
          <div class="relative h-1.5 overflow-hidden rounded-full bg-[#262626]">
            <span v-if="bar" class="absolute top-0 bottom-0 rounded-full bg-[#6a78ff]" :style="bar" />
          </div>
        </div>
      </div>
    </template>
    <template #footer>
      <UButton
        v-if="askTo"
        :to="askTo"
        color="neutral"
        variant="solid"
        class="h-11 justify-center bg-[#fafafa] text-sm font-semibold text-[#0a0a0a] hover:bg-white active:bg-white max-md:min-w-0 max-md:flex-1"
      >
        <AgentMark v-if="agentKind" :kind="agentKind" size="row" surface="light" />
        {{ askLabel }}
      </UButton>
      <UButton
        v-if="showMakeMain"
        type="button"
        icon="i-lucide-clapperboard"
        color="neutral"
        variant="solid"
        :loading="makingMain"
        class="h-11 justify-center bg-[#262626] text-sm font-semibold text-[#fafafa] hover:bg-[#2e2e2e] active:bg-[#2e2e2e] max-md:min-w-0 max-md:flex-1"
        @click="emit('makeMain')"
      >
        Make main video
      </UButton>
      <UButton
        type="button"
        icon="i-lucide-download"
        color="neutral"
        variant="solid"
        square
        aria-label="Download"
        class="size-11 shrink-0 justify-center bg-[#262626] text-[#fafafa] hover:bg-[#2e2e2e] active:bg-[#2e2e2e]"
        @click="emit('download')"
      />
      <UButton
        type="button"
        icon="i-lucide-trash-2"
        color="error"
        variant="solid"
        square
        aria-label="Move to trash"
        class="trash-danger size-11 shrink-0 justify-center bg-[#dc2626] hover:bg-[#ef4444]"
        @click="emit('trash')"
      />
    </template>
  </UModal>
</template>
