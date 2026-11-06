<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import type { ProjectCutRow, ProjectVersionView } from "~/features/review/projectPage";
import { cutTicks, kindIcon } from "~/features/review/projectPage";

const props = defineProps<{
  latest: ProjectVersionView | null;
  notes: string[];
  noteLabel: string;
  earlier: ProjectVersionView[];
  cuts: ProjectCutRow[];
  duration: number | null;
  moreCount: number;
  reviewTo: string | null;
  connectionsTo: string;
  agent: { name: string; kind: string } | null;
}>();

const emit = defineEmits<{
  versions: [];
  assets: [];
  openAsset: [id: string];
  upload: [files: File[]];
}>();

const dragging = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

function sendFiles(files: File[]): void {
  if (files.length > 0) {
    emit("upload", files);
  }
}

function chooseFiles(event: Event): void {
  const input = event.target as HTMLInputElement;
  sendFiles(Array.from(input.files ?? []));
  input.value = "";
}

function onDragOver(event: DragEvent): void {
  event.preventDefault();
  dragging.value = true;
}

function onDrop(event: DragEvent): void {
  event.preventDefault();
  dragging.value = false;
  sendFiles(Array.from(event.dataTransfer?.files ?? []));
}

function marker(time: number, duration: number): string {
  return `${Math.min(98, (time / duration) * 100)}%`;
}

const ticks = computed(() => cutTicks(props.duration ?? 0));
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div
      v-if="!latest"
      class="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pt-4 pb-10 md:flex-row md:items-start md:gap-8 md:px-8 md:pt-7"
    >
      <div
        class="flex aspect-[4/5] w-full shrink-0 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#333] px-6 text-center md:aspect-[9/16] md:h-auto md:w-[300px] md:self-start md:rounded-xl"
        :class="dragging ? 'bg-[#141414]' : undefined"
        @dragover="onDragOver"
        @dragleave="dragging = false"
        @drop="onDrop"
      >
        <span class="flex size-11 items-center justify-center rounded-xl bg-[#262626]">
          <UIcon name="i-lucide-upload" class="size-5" />
        </span>
        <p class="text-sm font-semibold">Add your original video</p>
        <p class="max-w-[220px] text-xs leading-snug text-[#737373]">Drop a file here. This is the raw cut your agent edits from.</p>
        <UButton
          type="button"
          icon="i-lucide-upload"
          color="neutral"
          variant="solid"
          size="xs"
          class="h-8 rounded-lg bg-[#fafafa] px-3 text-xs font-semibold text-[#0a0a0a] hover:bg-white"
          @click="fileInput?.click()"
        >
          Upload video
        </UButton>
        <input ref="fileInput" type="file" accept="video/*" class="hidden" @change="chooseFiles" />
      </div>
      <div class="flex w-full shrink-0 flex-col md:w-[460px]">
        <h2 class="text-[15px] font-semibold">Get your first cut</h2>
        <p class="mt-1 text-[13px] leading-snug text-[#a3a3a3]">Two things and your agent can start. Versions and notes show up here once it does.</p>
        <div class="mt-4 border-y border-[#1a1a1a]">
          <div class="flex items-center gap-3 border-b border-[#1a1a1a] py-3.5">
            <span class="flex size-6 shrink-0 items-center justify-center rounded-full text-xs text-[#a3a3a3] shadow-[inset_0_0_0_1px_#333]">1</span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium">Upload the original</span>
              <span class="block text-[13px] text-[#737373]">MOV or MP4. You can add b-roll, music and images later.</span>
            </span>
          </div>
          <div class="flex items-center gap-3 border-b border-[#1a1a1a] py-3.5">
            <span class="flex size-6 shrink-0 items-center justify-center rounded-full text-xs text-[#a3a3a3] shadow-[inset_0_0_0_1px_#333]">2</span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium">Connect an agent</span>
              <span class="block text-[13px] text-[#737373]">Claude, Grok or ChatGPT makes the edits.</span>
            </span>
            <span v-if="agent" class="flex shrink-0 items-center gap-1.5 text-sm">
              <AgentMark :kind="agent.kind" size="row" />
              <span class="font-medium">{{ agent.name }}</span>
            </span>
            <UButton
              v-else
              :to="connectionsTo"
              color="neutral"
              variant="solid"
              size="xs"
              class="h-8 shrink-0 rounded-lg bg-[#262626] px-3 text-xs font-medium text-[#fafafa] hover:bg-[#2e2e2e]"
            >
              Connect
            </UButton>
          </div>
          <div class="flex items-center gap-3 py-3.5 text-[#737373]">
            <span class="flex size-6 shrink-0 items-center justify-center rounded-full text-xs shadow-[inset_0_0_0_1px_#333]">3</span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium">Review V1</span>
              <span class="block text-[13px]">Your agent's first cut lands here, with what it changed.</span>
            </span>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pt-4 pb-28 md:flex-row md:items-start md:gap-8 md:px-8 md:pt-7 md:pb-8">
      <div class="group relative aspect-[4/5] w-full shrink-0 overflow-hidden rounded-2xl bg-[#141414] shadow-[inset_0_0_0_1px_transparent] transition-shadow duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:shadow-[inset_0_0_0_1px_#0011ff,0_0_24px_rgba(0,17,255,0.35)] focus-within:shadow-[inset_0_0_0_1px_#0011ff,0_0_24px_rgba(0,17,255,0.35)] md:aspect-[9/16] md:h-auto md:w-[300px] md:self-start md:rounded-xl">
        <img v-if="latest?.coverUrl" :src="latest.coverUrl" alt="" class="absolute inset-0 size-full object-cover" />
        <span class="pointer-events-none absolute top-2.5 left-2.5 z-10 flex h-6 items-center rounded-full bg-black/60 px-2.5 text-xs font-semibold md:h-6">
          {{ latest ? `${latest.label} · Latest` : "No version yet" }}
        </span>
        <NuxtLink
          v-if="latest && reviewTo"
          :to="reviewTo"
          class="absolute inset-0 outline-none"
          aria-label="Play"
        >
          <IconifyIcon
            name="andrsrxn:play"
            class="pointer-events-none absolute top-1/2 left-1/2 size-8 origin-center -translate-x-1/2 -translate-y-1/2 scale-100 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] transition-[scale] duration-500 ease-[cubic-bezier(0.34,1.45,0.64,1)] group-hover:scale-[0.84] group-focus-within:scale-[0.84]"
          />
        </NuxtLink>
      </div>

      <div class="flex w-full shrink-0 flex-col gap-4 md:w-[380px]">
        <div v-if="notes.length > 0" class="flex flex-col gap-2">
          <p class="text-xs font-semibold text-[#a3a3a3] md:text-xs">What changed · {{ noteLabel }}</p>
          <p v-for="note in notes" :key="note" class="flex items-center gap-2 text-[#d4d4d4]">
            <UIcon name="i-lucide-check" class="size-3.5 shrink-0 text-[#4ade80]" />
            <span class="text-[13px] md:text-[13px]">{{ note }}</span>
          </p>
        </div>
        <div class="hidden gap-2 md:flex">
          <UButton
            v-if="reviewTo"
            :to="reviewTo"
            icon="i-lucide-play"
            color="neutral"
            variant="solid"
            size="xs"
            class="h-[30px] rounded-lg bg-[#fafafa] px-3 text-xs font-semibold text-[#0a0a0a] hover:bg-white"
          >
            Review {{ latest?.label }}
          </UButton>
          <UButton
            v-if="reviewTo"
            :to="reviewTo"
            icon="i-lucide-message-square"
            color="neutral"
            variant="solid"
            size="xs"
            class="h-[30px] rounded-lg bg-[#262626] px-3 text-xs font-medium text-[#fafafa] hover:bg-[#2e2e2e]"
          >
            Add notes
          </UButton>
        </div>
        <div v-if="earlier.length > 0" class="hidden flex-col gap-0.5 border-t border-[#1a1a1a] pt-4 md:flex">
          <p class="mb-1.5 text-xs font-semibold text-[#a3a3a3]">Earlier versions</p>
          <button
            v-for="version in earlier"
            :key="version.id"
            type="button"
            class="flex h-8 items-center gap-2.5 rounded-md px-2 text-start hover:bg-[#141414]"
            @click="emit('versions')"
          >
            <UIcon :name="version.isOriginal ? 'i-lucide-lock' : 'i-lucide-history'" class="size-3.5 text-[#737373]" />
            <span class="flex-1 text-[13px]">{{ version.label }}</span>
            <span class="text-xs text-[#737373]">{{ version.sub }}</span>
          </button>
        </div>
      </div>

      <div v-if="cuts.length > 0 && duration" class="flex min-w-0 flex-1 flex-col gap-2">
        <p class="text-xs font-semibold text-[#a3a3a3]">
          In this cut
          <span class="ms-1 font-normal text-[#525252]">{{ cuts.length }}</span>
        </p>
        <div class="hidden flex-col gap-1 md:flex">
          <ProjectCutPopover v-for="row in cuts" :key="row.id" :row="row" :duration="duration" @open="emit('openAsset', row.id)" />
          <div class="relative mt-0.5 h-4 text-[11px] text-[#525252] tabular-nums md:ms-[216px]">
            <span
              v-for="tick in ticks"
              :key="tick.label"
              class="absolute top-0.5"
              :class="tick.edge === 'start' ? 'start-0' : tick.edge === 'end' ? 'end-0' : '-translate-x-1/2'"
              :style="tick.edge === 'mid' ? { left: tick.left } : undefined"
            >{{ tick.label }}</span>
          </div>
        </div>
        <div class="flex flex-col md:hidden">
          <button
            v-for="row in cuts"
            :key="row.id"
            type="button"
            class="flex flex-col gap-2.5 py-3 text-start"
            @click="emit('openAsset', row.id)"
          >
            <span class="flex items-center gap-3">
              <UIcon :name="kindIcon(row.kind)" class="size-5 text-[#a3a3a3]" />
              <span class="min-w-0 flex-1 truncate">{{ row.filename }}</span>
              <span class="text-[13px] text-[#737373] tabular-nums">{{ row.span }}</span>
            </span>
            <span class="relative ms-8 h-[30px] overflow-hidden rounded-lg bg-[#121212] shadow-[inset_0_0_0_1px_#1c1c1c]">
              <span
                v-for="tick in ticks.filter((tick) => tick.edge === 'mid')"
                :key="tick.left"
                class="absolute top-0 bottom-0 w-px bg-[#1f1f1f]"
                :style="{ left: tick.left }"
              />
              <span
                v-for="point in row.points"
                :key="point"
                class="absolute top-0 bottom-0 w-2 rounded-md bg-[#6a78ff]"
                :style="{ left: marker(point, duration) }"
              />
            </span>
          </button>
          <div class="relative ms-8 h-4 text-[11px] text-[#525252] tabular-nums">
            <span
              v-for="tick in ticks"
              :key="`phone-${tick.label}`"
              class="absolute top-0.5"
              :class="tick.edge === 'start' ? 'start-0' : tick.edge === 'end' ? 'end-0' : '-translate-x-1/2'"
              :style="tick.edge === 'mid' ? { left: tick.left } : undefined"
            >{{ tick.label }}</span>
          </div>
        </div>
        <UButton
          v-if="moreCount > 0"
          type="button"
          color="neutral"
          variant="solid"
          size="xs"
          trailing-icon="i-lucide-arrow-right"
          class="mt-2 h-9 self-start rounded-[10px] bg-[#262626] px-3.5 text-[13px] font-medium text-[#fafafa] hover:bg-[#2e2e2e] md:mt-1.5 md:h-[26px] md:rounded-lg md:bg-transparent md:px-2.5 md:text-xs md:text-[#d4d4d4] md:shadow-[inset_0_0_0_1px_#262626]"
          @click="emit('assets')"
        >
          {{ moreCount }} more in Assets
        </UButton>
      </div>
    </div>

    <div v-if="reviewTo" class="absolute inset-x-0 bottom-0 flex gap-2 bg-gradient-to-b from-transparent to-[#0a0a0a] px-4 pt-6 pb-8 md:hidden">
      <UButton
        :to="reviewTo"
        icon="i-lucide-play"
        color="neutral"
        variant="solid"
        class="h-12 flex-1 justify-center rounded-xl bg-[#fafafa] text-[15px] font-semibold text-[#0a0a0a] hover:bg-white"
      >
        Review {{ latest?.label }}
      </UButton>
      <UButton
        :to="reviewTo"
        icon="i-lucide-message-square"
        color="neutral"
        variant="solid"
        square
        aria-label="Add notes"
        class="size-12 justify-center rounded-xl bg-[#262626] text-[#fafafa] hover:bg-[#2e2e2e]"
      />
    </div>
  </div>
</template>
