<script setup lang="ts">
import type { ProjectVersionView } from "~/features/review/projectPage";

const props = defineProps<{
  versions: ProjectVersionView[];
  reviewTo: (id: string) => string;
}>();

const emit = defineEmits<{
  upload: [files: File[]];
}>();

const ghosts = [
  { label: "V1", note: "First cut from your agent", opacity: "opacity-100" },
  { label: "V2", note: "After your notes", opacity: "opacity-60" },
  { label: "V3", note: "And so on", opacity: "opacity-30" },
];

const original = computed(() => props.versions.find((version) => version.isOriginal) ?? null);
const renders = computed(() => props.versions.filter((version) => !version.isOriginal));
const showGuide = computed(() => renders.value.length === 0);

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
</script>

<template>
  <div class="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-8 md:py-7">
    <div v-if="showGuide" class="flex flex-col gap-5">
      <div class="max-w-[560px]">
        <h2 class="text-[15px] font-semibold">Every cut is saved here</h2>
        <p class="mt-1 text-[13px] leading-snug text-fg-3">Each time your agent makes a cut, it becomes a new version. Your original never changes, so you can go back to anything.</p>
      </div>
      <div class="grid grid-cols-2 items-start gap-3 md:flex md:gap-4">
        <div class="flex min-w-0 flex-col gap-2.5 md:w-[200px] md:shrink-0">
          <div
            v-if="!original"
            class="flex aspect-[9/16] cursor-pointer flex-col items-center justify-center gap-3 rounded-[12px] border border-dashed border-line-2 px-[18px] text-center transition-colors hover:border-fg-5 hover:bg-panel md:h-[356px] md:aspect-auto"
            :class="dragging ? 'border-fg-5 bg-panel' : undefined"
            @dragover="onDragOver"
            @dragleave="dragging = false"
            @drop="onDrop"
          >
            <span class="flex size-10 items-center justify-center rounded-[11px] bg-well text-fg-3 shadow-[inset_0_0_0_1px_var(--av-line)]">
              <UIcon name="i-lucide-upload" class="size-4" />
            </span>
            <p class="text-xs leading-snug text-fg-4">Drop your raw video here</p>
            <UButton
              type="button"
              icon="i-lucide-upload"
              color="neutral"
              variant="solid"
              size="xs"
              class="h-[30px] rounded-chrome bg-fg px-3 text-xs font-semibold text-page hover:bg-fg-max"
              @click="fileInput?.click()"
            >
              Upload video
            </UButton>
            <input ref="fileInput" type="file" accept="video/*" class="hidden" @change="chooseFiles" />
          </div>
          <NuxtLink
            v-else
            :to="reviewTo(original.id)"
            class="group relative block aspect-[9/16] overflow-hidden rounded-[12px] bg-well no-underline shadow-[0_0_24px_rgba(0,17,255,0)] transition-shadow duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] outline-none hover:shadow-[0_0_24px_rgba(0,17,255,0.35)] focus-visible:shadow-[0_0_24px_rgba(0,17,255,0.35)] md:h-[356px] md:aspect-auto"
          >
            <img v-if="original.coverUrl" :src="original.coverUrl" alt="" class="absolute inset-0 size-full object-cover" />
            <UIcon name="i-lucide-lock" class="absolute top-2 right-2 size-3" />
            <span class="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_transparent] transition-shadow duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:shadow-[inset_0_0_0_1px_#0011ff] group-focus-visible:shadow-[inset_0_0_0_1px_#0011ff]" />
          </NuxtLink>
          <span class="flex flex-col leading-snug">
            <span class="flex items-center gap-1.5 font-semibold text-fg">
              {{ original ? (original.isLatest ? `${original.label} · Latest` : original.label) : "Original" }}
              <UIcon v-if="!original" name="i-lucide-lock" class="size-3 text-fg-4" />
            </span>
            <span class="text-xs text-fg-4">{{ original ? original.sub : "Your raw video, never edited" }}</span>
            <span v-if="original?.note" class="text-xs text-fg-3">{{ original.note }}</span>
          </span>
        </div>
        <div v-for="ghost in ghosts" :key="ghost.label" class="flex min-w-0 flex-col gap-2.5 md:w-[200px] md:shrink-0">
          <div class="flex aspect-[9/16] flex-col justify-end gap-2 rounded-[12px] bg-page p-3.5 ring-1 ring-inset ring-line-strong dark:ring-hairline md:h-[356px] md:aspect-auto" :class="ghost.opacity">
            <span class="h-2 w-[70%] rounded-[4px] bg-line-strong dark:bg-hairline" />
            <span class="h-2 w-[45%] rounded-[4px] bg-line-strong dark:bg-hairline" />
          </div>
          <span class="flex flex-col leading-snug">
            <span class="font-semibold text-fg-3">{{ ghost.label }}</span>
            <span class="text-xs text-fg-3">{{ ghost.note }}</span>
          </span>
        </div>
      </div>
    </div>

    <div v-else class="hidden items-start gap-4 md:flex">
      <NuxtLink
        v-for="version in versions"
        :key="version.id"
        :to="reviewTo(version.id)"
        class="flex w-[200px] flex-col gap-2 no-underline"
      >
        <span
          class="relative aspect-[9/16] overflow-hidden rounded-[10px] bg-well"
          :class="version.isLatest ? 'shadow-[0_0_0_2px_var(--av-link)]' : undefined"
        >
          <img v-if="version.coverUrl" :src="version.coverUrl" alt="" class="absolute inset-0 size-full object-cover" />
          <UIcon v-if="version.isOriginal" name="i-lucide-lock" class="absolute top-2 right-2 size-3" />
        </span>
        <span class="flex flex-col leading-snug">
          <span class="font-semibold text-fg">{{ version.isLatest ? `${version.label} · Latest` : version.label }}</span>
          <span class="text-xs text-fg-4">{{ version.sub }}</span>
          <span v-if="version.note" class="text-xs text-fg-3">{{ version.note }}</span>
        </span>
      </NuxtLink>
    </div>
    <div v-if="!showGuide" class="flex flex-col md:hidden">
      <NuxtLink
        v-for="version in versions"
        :key="version.id"
        :to="reviewTo(version.id)"
        class="flex items-center gap-3.5 border-b border-well py-2.5 no-underline"
      >
        <span
          class="relative aspect-[9/16] w-[54px] shrink-0 overflow-hidden rounded-lg bg-well"
          :class="version.isLatest ? 'shadow-[0_0_0_2px_var(--av-fg)]' : undefined"
        >
          <img v-if="version.coverUrl" :src="version.coverUrl" alt="" class="absolute inset-0 size-full object-cover" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col leading-snug">
          <span class="font-semibold text-fg">{{ version.isLatest ? `${version.label} · Latest` : version.label }}</span>
          <span class="text-[13px] text-fg-4">{{ version.sub }}</span>
          <span v-if="version.note" class="text-[13px] text-fg-3">{{ version.note }}</span>
        </span>
        <UIcon :name="version.isOriginal ? 'i-lucide-lock' : 'i-lucide-chevron-right'" class="size-4 text-fg-5" />
      </NuxtLink>
    </div>
  </div>
</template>
