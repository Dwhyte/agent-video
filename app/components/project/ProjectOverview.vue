<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import ProjectOverviewPhone from "~/components/project/ProjectOverviewPhone.vue";
import ProjectPreviewProgress from "~/components/project/ProjectPreviewProgress.vue";
import type { ProjectCutRow, ProjectFirstCut, ProjectHeadline, ProjectHistoryRow, ProjectVersionView } from "~/features/review/projectPage";
import { connectionPlatform, cutTicks, kindIcon } from "~/features/review/projectPage";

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
  needsAgent: boolean;
  connections: { id: string; name: string; kind: string }[];
  assetCount: number;
  assetSummary: string;
  attentionCount: number;
  retrying: boolean;
  pickingId: string | null;
  firstCut: ProjectFirstCut | null;
  firstCutPhase: "ready" | "making" | null;
  firstCutElapsed: string;
  /** Phone only: status line and the version timeline. */
  headline: ProjectHeadline | null;
  history: ProjectHistoryRow[];
  versionTo: (takeId: string) => string;
}>();


// Agent picked, no V1 yet: every section is a quiet outline saying what will fill it.
const agentName = computed(() => props.agent?.name ?? "Your agent");
const making = computed(() => props.firstCutPhase === "making");
const outlineTone = computed(() => (making.value ? "border-fg-5" : "border-line-strong"));
const fillTone = computed(() => (making.value ? "bg-line-strong" : "bg-line-2"));
const trackTone = computed(() => (making.value ? "shadow-[inset_0_0_0_1px_var(--av-line)]" : "shadow-[inset_0_0_0_1px_var(--av-hairline)]"));
const changeBars = ["62%", "50%", "56%"];
const skeletonRows = [
  { icon: "i-lucide-film", bar: "120px", block: { left: "1%", width: "18%" } },
  { icon: "i-lucide-film", bar: "92px", block: { left: "16%", width: "22%" } },
  { icon: "i-lucide-image", bar: "108px", block: { left: "86%", width: "12%" } },
  { icon: "i-lucide-audio-lines", bar: "136px", block: { left: "0%", width: "100%" } },
];

const emit = defineEmits<{
  versions: [];
  assets: [];
  openAsset: [id: string];
  upload: [files: File[]];
  pick: [id: string];
  retry: [];
  copyPrompt: [];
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

// Live preview state. The page refetches on every TakeUpdated broadcast,
// so latest.previewState walks pending → processing → ready | failed on its own.
const previewWorking = computed(() => {
  const state = props.latest?.previewState;
  return (state === "pending" || state === "processing") && !props.latest?.coverUrl;
});
const workingStartedAt = ref(Date.now());
const retried = ref(false);
const failedAgain = ref(false);
// True once a preview we watched being made lands as ready (drives the green edge + row label).
const justReady = ref(false);
const readyNoCover = computed(() => props.latest?.previewState === "ready" && !props.latest?.coverUrl);
const now = ref(Date.now());
let clock: ReturnType<typeof setInterval> | undefined;

watch(
  () => props.latest?.previewState,
  (state, previous) => {
    const working = state === "pending" || state === "processing";
    const wasWorking = previous === "pending" || previous === "processing";

    if (working && !wasWorking) {
      workingStartedAt.value = Date.now();
      failedAgain.value = false;
    }

    if (state === "failed" && retried.value && wasWorking) {
      failedAgain.value = true;
    }

    if (working) {
      justReady.value = false;
    }

    if (state === "ready") {
      if (wasWorking) {
        justReady.value = true;
      }
      retried.value = false;
      failedAgain.value = false;
    }

    if (working && !clock) {
      clock = setInterval(() => {
        now.value = Date.now();
      }, 1000);
    } else if (!working && clock) {
      clearInterval(clock);
      clock = undefined;
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  if (clock) {
    clearInterval(clock);
  }
});

const rowElapsed = computed(() => {
  const seconds = Math.max(0, Math.floor((now.value - workingStartedAt.value) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
});

function retry(): void {
  retried.value = true;
  emit("retry");
}
const attentionLabel = computed(() => {
  if (props.attentionCount === 0) {
    return "";
  }

  return `${props.attentionCount} ${props.attentionCount === 1 ? "needs" : "need"} attention`;
});
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div
      v-if="!latest"
      class="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pt-4 pb-10 md:flex-row md:items-start md:gap-8 md:px-8 md:pt-7"
    >
      <div
        class="flex aspect-[4/5] w-full shrink-0 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line-strong px-6 text-center md:aspect-[9/16] md:h-auto md:w-[300px] md:self-start md:rounded-xl"
        :class="dragging ? 'bg-well' : undefined"
        @dragover="onDragOver"
        @dragleave="dragging = false"
        @drop="onDrop"
      >
        <span class="flex size-10 items-center justify-center rounded-[11px] bg-well text-fg-3 shadow-[inset_0_0_0_1px_var(--av-line)]">
          <UIcon name="i-lucide-upload" class="size-4" />
        </span>
        <p class="text-sm font-semibold">Add your original video</p>
        <p class="max-w-[220px] text-xs leading-snug text-fg-4">Drop a file here. This is the raw cut your agent edits from.</p>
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
      <div class="flex w-full shrink-0 flex-col md:w-[460px]">
        <h2 class="text-[15px] font-semibold">Get your first cut</h2>
        <p class="mt-1 text-[13px] leading-snug text-fg-3">Two things and your agent can start. Versions and notes show up here once it does.</p>
        <div class="mt-4 border-y border-subtle">
          <div class="flex items-center gap-3 border-b border-subtle py-3.5">
            <span class="flex size-6 shrink-0 items-center justify-center rounded-full text-xs text-fg-3 shadow-[inset_0_0_0_1px_var(--av-line-strong)]">1</span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium">Upload the original</span>
              <span class="block text-[13px] text-fg-4">MOV or MP4. You can add b-roll, music and images later.</span>
            </span>
          </div>
          <div class="flex items-center gap-3 border-b border-subtle py-3.5">
            <span class="flex size-6 shrink-0 items-center justify-center rounded-full text-xs text-fg-3 shadow-[inset_0_0_0_1px_var(--av-line-strong)]">2</span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium">Connect an agent</span>
              <span class="block text-[13px] text-fg-4">Claude, Grok or ChatGPT makes the edits.</span>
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
              class="h-[30px] shrink-0 rounded-chrome bg-line px-3 text-xs font-medium text-fg hover:bg-line-2"
            >
              Connect
            </UButton>
          </div>
          <div class="flex items-center gap-3 py-3.5 text-fg-4">
            <span class="flex size-6 shrink-0 items-center justify-center rounded-full text-xs shadow-[inset_0_0_0_1px_var(--av-line-strong)]">3</span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium">Review V1</span>
              <span class="block text-[13px]">Your agent's first cut lands here, with what it changed.</span>
            </span>
          </div>
        </div>
      </div>
    </div>
    <div
      v-else
      class="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pt-4 pb-10 md:flex-row md:items-start md:gap-8 md:px-8 md:pt-7 md:pb-8"
    >
      <ProjectOverviewPhone
        v-if="!needsAgent && latest"
        class="md:hidden"
        :latest="latest"
        :headline="headline"
        :history="history"
        :review-to="reviewTo"
        :version-to="versionTo"
        :agent-name="agentName"
        :first-cut="firstCut"
        :first-cut-phase="firstCutPhase"
        :first-cut-elapsed="firstCutElapsed"
        :retrying="retrying"
        @copy-prompt="emit('copyPrompt')"
        @retry="retry"
      />
      <div
        class="relative aspect-[4/5] w-full shrink-0 overflow-hidden rounded-2xl bg-well md:aspect-[9/16] md:h-auto md:w-[300px] md:self-start md:rounded-xl"
        :class="[needsAgent ? undefined : 'max-md:hidden', latest?.canPlay ? 'group shadow-[0_0_24px_rgba(0,17,255,0)] transition-shadow duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:shadow-[0_0_24px_rgba(0,17,255,0.35)] focus-within:shadow-[0_0_24px_rgba(0,17,255,0.35)]' : '']"
      >
        <img v-if="latest?.coverUrl" :src="latest.coverUrl" alt="" class="preview-cover absolute inset-0 size-full object-cover" />
        <ProjectPreviewProgress
          v-if="previewWorking && latest"
          :state="latest.previewState === 'processing' ? 'processing' : 'pending'"
          :started-at="workingStartedAt"
          class="rounded-[inherit]"
        />
        <span
          v-if="latest?.canPlay"
          class="pointer-events-none absolute inset-0 z-10 rounded-[inherit] shadow-[inset_0_0_0_1px_transparent] transition-shadow duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:shadow-[inset_0_0_0_1px_#0011ff] group-focus-within:shadow-[inset_0_0_0_1px_#0011ff]"
        />
        <span
          v-if="justReady"
          class="ready-flash pointer-events-none absolute inset-0 z-10 rounded-[inherit] shadow-[inset_0_0_0_1.5px_var(--av-ok)]"
          aria-hidden="true"
        />
        <span class="pointer-events-none absolute top-2.5 left-2.5 z-10 flex h-6 items-center rounded-full bg-black/70 px-2.5 text-xs font-semibold text-white">
          {{ (needsAgent || firstCutPhase) && latest?.isOriginal ? "Original" : latest ? `${latest.label} · Latest` : "No version yet" }}
        </span>
        <NuxtLink
          v-if="latest?.canPlay && reviewTo && !previewWorking"
          :to="reviewTo"
          class="absolute inset-0 outline-none"
          aria-label="Play"
        >
          <span v-if="readyNoCover" class="pointer-events-none absolute inset-x-0 top-1/2 mt-8 px-7 text-center">
            <span class="block text-sm font-semibold">Preview ready</span>
            <span class="mt-1 block text-xs leading-snug text-fg-4">We couldn't grab a cover image. Play to watch it.</span>
          </span>
          <IconifyIcon
            name="andrsrxn:play"
            class="pointer-events-none absolute top-1/2 left-1/2 size-8 origin-center -translate-x-1/2 -translate-y-1/2 scale-100 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] transition-[scale] duration-500 ease-[cubic-bezier(0.34,1.45,0.64,1)] group-hover:scale-[0.84] group-focus-within:scale-[0.84] group-hover:[--play-fill:#0011ff] group-hover:[--play-fill-opacity:1] group-focus-within:[--play-fill:#0011ff] group-focus-within:[--play-fill-opacity:1]"
          />
        </NuxtLink>
        <div v-else-if="latest?.previewFailed" class="absolute inset-0 flex flex-col items-center justify-center gap-1 px-7 text-center">
          <UIcon name="i-lucide-video-off" class="mb-1 size-6 text-fg-4" />
          <p class="text-sm font-semibold">{{ failedAgain ? "Still no preview" : "No preview yet" }}</p>
          <p class="max-w-[230px] text-xs leading-snug text-fg-4">
            {{ failedAgain ? "We tried again and couldn't read this video." : "We couldn't read this video." }}
            Your file is safe, and your agent can still edit from the original.
          </p>
          <UButton
            type="button"
            icon="i-lucide-refresh-cw"
            color="neutral"
            variant="solid"
            size="xs"
            class="mt-2 h-7 rounded-chrome bg-line px-2.5 text-xs font-medium text-fg hover:bg-line-2"
            :disabled="retrying"
            @click="retry"
          >
            Try again
          </UButton>
        </div>
        <p v-else-if="latest && !latest.canPlay && !previewWorking" class="absolute inset-0 flex items-center justify-center px-7 text-center text-sm text-fg-3">
          Preparing preview
        </p>
      </div>

      <div v-if="needsAgent && latest" class="flex w-full shrink-0 flex-col md:w-[480px]">
        <h2 class="text-[15px] font-semibold">Pick an agent to start</h2>
        <p class="mt-1 text-[13px] leading-snug text-fg-3">Your original is in. Choose who makes the first cut. It shows up here as V1.</p>
        <div class="mt-4 flex flex-col gap-2">
          <div
            v-for="connection in connections"
            :key="connection.id"
            class="flex items-center gap-3 rounded-[12px] bg-well px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--av-line-2)]"
          >
            <span class="flex size-9 shrink-0 items-center justify-center rounded-[8px] bg-white">
              <AgentMark :kind="connection.kind" size="header" surface="light" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-semibold">{{ connection.name }}</span>
              <span class="block text-xs text-fg-4">{{ connectionPlatform(connection.kind) }} · Connected</span>
            </span>
            <UButton
              type="button"
              color="neutral"
              variant="solid"
              size="xs"
              class="h-8 shrink-0 rounded-chrome bg-fg px-3 text-[13px] font-semibold text-page hover:bg-fg-soft"
              :loading="pickingId === connection.id"
              :disabled="pickingId !== null"
              @click="emit('pick', connection.id)"
            >
              Use {{ connection.name }}
            </UButton>
          </div>
        </div>
        <NuxtLink :to="connectionsTo" class="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-fg-3 no-underline transition-colors duration-150 hover:text-fg">
          <UIcon name="i-lucide-plus" class="size-3.5" />
          {{ connections.length > 0 ? "Connect another agent" : "Connect an agent" }}
        </NuxtLink>
        <p class="mt-6 text-xs font-semibold text-fg-3">In this project</p>
        <div class="mt-3 border-y border-line">
          <div class="flex items-center gap-3 border-b border-line py-3">
            <UIcon name="i-lucide-film" class="size-4 shrink-0 text-fg-3" />
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium">{{ latest.filename }}</span>
              <span class="block text-xs text-fg-4">
                Original · {{ latest.sizeLabel }}
                <template v-if="latest.previewFailed"> · <span class="text-warn">{{ failedAgain ? "preview failed again" : "preview failed" }}</span></template>
                <template v-else-if="latest.previewState === 'pending'"> · <span class="text-link">queued</span></template>
                <template v-else-if="latest.previewState === 'processing'"> · <span class="text-link tabular-nums">making preview · {{ rowElapsed }}</span></template>
                <template v-else-if="readyNoCover"> · <span class="text-ok">preview ready · no cover</span></template>
                <template v-else-if="justReady"> · <span class="text-ok">preview ready</span></template>
                <template v-else-if="!latest.canPlay"> · Preparing preview</template>
              </span>
            </span>
            <UButton
              v-if="latest.previewFailed"
              type="button"
              color="neutral"
              variant="solid"
              size="xs"
              class="h-7 shrink-0 rounded-chrome bg-line px-2.5 text-xs font-medium text-fg hover:bg-line-2"
              :disabled="retrying"
              @click="retry"
            >
              Try again
            </UButton>
          </div>
          <button type="button" class="flex w-full items-center gap-3 py-3 text-start" @click="emit('assets')">
            <UIcon name="i-lucide-layers" class="size-4 shrink-0 text-fg-3" />
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium">{{ assetCount }} {{ assetCount === 1 ? "asset" : "assets" }}</span>
              <span v-if="assetSummary || attentionLabel" class="block text-xs text-fg-4">
                {{ assetSummary }}<template v-if="attentionLabel">{{ assetSummary ? ", " : "" }}<span class="text-warn">{{ attentionLabel }}</span></template>
              </span>
            </span>
            <UIcon name="i-lucide-chevron-right" class="size-4 shrink-0 text-fg-4" />
          </button>
        </div>
      </div>

      <div v-else-if="firstCutPhase && firstCut && latest" class="hidden w-full shrink-0 flex-col md:flex md:w-[380px]">
        <template v-if="firstCutPhase === 'ready'">
          <h2 class="text-[15px] font-semibold">Ask {{ agentName }} for the first cut</h2>
          <p class="mt-1 text-[13px] leading-snug text-fg-3">
            {{ agentName }} is connected to this project. Tell it what you want in your {{ agentName }} chat, or start with this:
          </p>
          <div class="mt-4 rounded-[12px] bg-well p-3.5 shadow-[inset_0_0_0_1px_var(--av-line-2)]">
            <p class="text-[13px] leading-snug text-fg-soft">{{ firstCut.prompt }}</p>
            <div class="mt-3 flex flex-wrap gap-2">
              <UButton
                type="button"
                icon="i-lucide-copy"
                color="neutral"
                variant="solid"
                size="xs"
                class="h-[30px] rounded-chrome bg-fg px-3 text-xs font-semibold text-page hover:bg-fg-max"
                @click="emit('copyPrompt')"
              >
                Copy prompt
              </UButton>
              <UButton
                v-if="reviewTo"
                :to="reviewTo"
                icon="i-lucide-play"
                color="neutral"
                variant="solid"
                size="xs"
                class="h-[30px] rounded-chrome bg-page px-3 text-xs font-medium text-fg ring-1 ring-inset ring-line-strong hover:bg-line-2"
              >
                Review Original
              </UButton>
            </div>
          </div>
        </template>
        <template v-else>
          <h2 class="text-[15px] font-semibold">{{ agentName }} is making V1</h2>
          <p class="mt-1 text-[13px] leading-snug text-fg-3">
            Keep chatting with {{ agentName }} while it works. V1 shows up here the moment it's done.
          </p>
          <div v-if="reviewTo" class="mt-4 flex flex-wrap gap-2">
            <UButton
              :to="reviewTo"
              icon="i-lucide-play"
              color="neutral"
              variant="solid"
              size="xs"
              class="h-[30px] rounded-chrome bg-page px-3 text-xs font-medium text-fg ring-1 ring-inset ring-line-strong hover:bg-line-2"
            >
              Review Original
            </UButton>
            <UButton
              :to="reviewTo"
              icon="i-lucide-message-square"
              color="neutral"
              variant="solid"
              size="xs"
              class="h-[30px] rounded-chrome bg-page px-3 text-xs font-medium text-fg ring-1 ring-inset ring-line-strong hover:bg-line-2"
            >
              Add notes
            </UButton>
          </div>
        </template>

        <div class="mt-5 border-t border-subtle pt-4">
          <p class="text-xs font-semibold text-fg-3">What changed</p>
          <div class="mt-3 flex flex-col gap-3" aria-hidden="true">
            <span v-for="width in changeBars" :key="width" class="flex items-center gap-2.5">
              <span class="size-3 shrink-0 rounded-full border border-dashed transition-colors duration-500" :class="outlineTone" />
              <span class="h-1.5 rounded-full transition-colors duration-500" :class="[fillTone, making ? 'animate-pulse' : undefined]" :style="{ width }" />
            </span>
          </div>
          <p class="mt-3 text-xs text-fg-4">
            {{ making ? `Fills in as ${agentName} finishes each change.` : `What ${agentName} changes in V1 is listed here.` }}
          </p>
        </div>

        <div class="mt-4 border-t border-subtle pt-4">
          <p class="text-xs font-semibold text-fg-3">Versions</p>
          <div class="mt-2 flex flex-col">
            <div class="flex h-8 items-center gap-2.5">
              <UIcon v-if="making" name="i-lucide-loader-circle" class="size-3.5 shrink-0 animate-spin text-link" />
              <span v-else class="size-3.5 shrink-0 rounded-full border border-dashed border-fg-6" />
              <span class="flex-1 text-[13px]" :class="making ? 'text-fg' : 'text-fg-3'">V1</span>
              <span class="text-xs tabular-nums" :class="making ? 'text-link' : 'text-fg-3'">
                {{ making ? `In progress · ${firstCutElapsed}` : `Waiting on ${agentName}` }}
              </span>
            </div>
            <button type="button" class="flex h-8 items-center gap-2.5 text-start" @click="emit('versions')">
              <UIcon name="i-lucide-lock" class="size-3.5 shrink-0 text-fg-4" />
              <span class="flex-1 text-[13px]">Original</span>
              <span class="text-xs text-fg-4">{{ latest.sub }}</span>
            </button>
          </div>
        </div>
      </div>

      <div v-else class="hidden w-full shrink-0 flex-col gap-4 md:flex md:w-[380px]">
        <div v-if="notes.length > 0" class="hidden flex-col gap-2 md:flex">
          <p class="text-xs font-semibold text-fg-3 md:text-xs">What changed · {{ noteLabel }}</p>
          <p v-for="note in notes" :key="note" class="flex items-center gap-2 text-fg-2">
            <UIcon name="i-lucide-check" class="size-3.5 shrink-0 text-ok" />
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
            class="h-[30px] rounded-lg bg-fg px-3 text-xs font-semibold text-page hover:bg-fg-max"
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
            class="h-[30px] rounded-lg bg-line px-3 text-xs font-medium text-fg hover:bg-line-2"
          >
            Add notes
          </UButton>
        </div>
        <div v-if="earlier.length > 0" class="hidden flex-col gap-0.5 border-t border-subtle pt-4 md:flex">
          <p class="mb-1.5 text-xs font-semibold text-fg-3">Earlier versions</p>
          <button
            v-for="version in earlier"
            :key="version.id"
            type="button"
            class="flex h-8 items-center gap-2.5 rounded-md px-2 text-start hover:bg-well"
            @click="emit('versions')"
          >
            <UIcon :name="version.isOriginal ? 'i-lucide-lock' : 'i-lucide-history'" class="size-3.5 text-fg-4" />
            <span class="flex-1 text-[13px]">{{ version.label }}</span>
            <span class="text-xs text-fg-4">{{ version.sub }}</span>
          </button>
        </div>
      </div>

      <div v-if="!needsAgent && cuts.length > 0 && duration" class="hidden min-w-0 flex-1 flex-col gap-2 md:flex">
        <p class="text-xs font-semibold text-fg-3">
          In this cut
          <span class="ms-1 font-normal text-fg-5">{{ cuts.length }}</span>
        </p>
        <div class="hidden flex-col gap-1 md:flex">
          <ProjectCutPopover v-for="row in cuts" :key="row.id" :row="row" :duration="duration" @open="emit('openAsset', row.id)" />
          <div class="relative mt-0.5 h-4 text-[11px] text-fg-5 tabular-nums md:ms-[216px]">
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
              <UIcon :name="kindIcon(row.kind)" class="size-5 text-fg-3" />
              <span class="min-w-0 flex-1 truncate">{{ row.filename }}</span>
              <span class="text-[13px] text-fg-4 tabular-nums">{{ row.span }}</span>
            </span>
            <span class="relative ms-8 h-[30px] overflow-hidden rounded-lg bg-raised shadow-[inset_0_0_0_1px_var(--av-hairline)]">
              <span
                v-for="tick in ticks.filter((tick) => tick.edge === 'mid')"
                :key="tick.left"
                class="absolute top-0 bottom-0 w-px bg-hairline"
                :style="{ left: tick.left }"
              />
              <span
                v-for="point in row.points"
                :key="point"
                class="absolute top-0 bottom-0 w-2 rounded-md bg-link"
                :style="{ left: marker(point, duration) }"
              />
            </span>
          </button>
          <div class="relative ms-8 h-4 text-[11px] text-fg-5 tabular-nums">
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
          class="mt-2 h-9 self-start rounded-[10px] bg-line px-3.5 text-[13px] font-medium text-fg hover:bg-line-2 md:mt-1.5 md:h-[26px] md:rounded-lg md:bg-transparent md:px-2.5 md:text-xs md:text-fg-2 md:shadow-[inset_0_0_0_1px_var(--av-line)]"
          @click="emit('assets')"
        >
          {{ moreCount }} more in Assets
        </UButton>
      </div>
      <div v-else-if="firstCutPhase" class="hidden min-w-0 flex-1 flex-col gap-2 md:flex">
        <p class="text-xs font-semibold text-fg-3">In this cut</p>
        <div class="flex flex-col gap-1" aria-hidden="true">
          <div v-for="(row, index) in skeletonRows" :key="index" class="flex h-[52px] items-center gap-3">
            <span class="flex w-[200px] shrink-0 items-center gap-3">
              <UIcon :name="row.icon" class="size-3.5 shrink-0 text-fg-3" />
              <span class="h-1.5 rounded-full transition-colors duration-500" :class="fillTone" :style="{ width: row.bar }" />
            </span>
            <span class="relative h-8 flex-1 rounded-lg transition-shadow duration-500" :class="trackTone">
              <span
                v-for="tick in ['25%', '50%', '75%']"
                :key="tick"
                class="absolute top-0 bottom-0 w-px"
                :class="making ? 'bg-hairline' : 'bg-well'"
                :style="{ left: tick }"
              />
              <span
                class="absolute top-1 bottom-1 rounded-md border border-dashed transition-colors duration-500"
                :class="[outlineTone, making ? 'animate-pulse' : undefined]"
                :style="row.block"
              />
            </span>
          </div>
        </div>
        <p class="mt-3 flex items-center gap-2 text-xs text-fg-3">
          <span class="size-1.5 shrink-0 rounded-full bg-link" />
          {{
            making
              ? `${agentName} is picking clips. They line up here when V1 is ready.`
              : `Every clip, image and sound ${agentName} puts in V1 lines up here on its timeline.`
          }}
        </p>
        <UButton
          v-if="assetCount > 0"
          type="button"
          color="neutral"
          variant="solid"
          size="xs"
          trailing-icon="i-lucide-arrow-right"
          class="mt-1.5 h-[26px] self-start rounded-chrome bg-page px-2.5 text-xs font-medium text-fg ring-1 ring-inset ring-line-strong hover:bg-well"
          @click="emit('assets')"
        >
          {{ assetCount }} in Assets
        </UButton>
      </div>
    </div>

  </div>
</template>

<style scoped>
.preview-cover {
  animation: preview-cover-in 0.6s ease-out;
}

/* Green edge holds while the cover fades in, then eases out. */
.ready-flash {
  animation: ready-flash 4s ease-out forwards;
}

@keyframes ready-flash {
  0%,
  60% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

@keyframes preview-cover-in {
  from {
    opacity: 0;
  }
}
</style>
