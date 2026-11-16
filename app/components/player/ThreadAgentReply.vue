<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import { versionMeta, type PlayerAgent, type PlayerVersion, type ThreadChange } from "~/features/review/player";
import StreamText from "~/components/player/StreamText.vue";
import { formatTimestamp } from "~/lib/mediaPreview";
import { streamMs } from "~/lib/streamText";

const props = defineProps<{
  agent: PlayerAgent;
  when: string;
  text: string;
  version: PlayerVersion | null;
  changes: ThreadChange[];
  playingId: string | null;
  disputing: string | null;
  /** Just arrived: stream the words in. */
  stream?: boolean;
}>();

// Only the arrival streams; later updates (a new reply, a cover) just show.
const streaming = props.stream === true;
const after = streaming ? { animationDelay: `${streamMs(props.text)}ms` } : undefined;

const emit = defineEmits<{
  play: [takeId: string];
  playAt: [takeId: string, seconds: number];
  seek: [seconds: number];
  dispute: [checkId: string];
}>();

// A row opens the new version where the change landed. Without a version, seek the current one.
function openChange(change: ThreadChange): void {
  if (props.version) {
    emit("playAt", props.version.id, change.afterSeconds);
    return;
  }

  emit("seek", change.timeSeconds);
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div class="flex items-center gap-2" :class="{ 'stream-head': streaming }">
      <span class="flex size-5 shrink-0 items-center justify-center"><AgentMark :kind="agent.kind" size="well" /></span>
      <span class="text-[13px] font-semibold text-fg">{{ agent.name }}</span>
      <span class="text-[11px] text-fg-4">{{ when }}</span>
    </div>
    <div class="flex flex-col gap-3">
      <span class="text-sm leading-[1.5] text-pretty text-fg-soft"><StreamText :text="text" :stream="streaming" /></span>
      <button
        v-if="version"
        type="button"
        class="flex items-center gap-2.5 self-stretch text-left lg:min-w-[300px] lg:gap-3.5 lg:self-start"
        :class="{ 'stream-after': streaming }"
        :style="after"
        @click="emit('play', version.id)"
      >
        <span
          class="relative w-8 shrink-0 overflow-hidden rounded-[5px] bg-hairline aspect-[9/16] lg:w-11 lg:rounded-[6px]"
          :class="playingId === version.id ? 'shadow-[0_0_0_2px_var(--av-fg)]' : ''"
        >
          <img v-if="version.coverUrl" :src="version.coverUrl" alt="" class="absolute inset-0 size-full object-cover" />
          <span v-if="playingId !== version.id" class="absolute inset-0 flex items-center justify-center bg-black/40">
            <UIcon name="i-lucide-play" class="ml-0.5 size-3.5 text-white" />
          </span>
        </span>
        <span class="flex min-w-0 flex-1 flex-col leading-[1.35]">
          <span class="text-[13px] font-semibold">{{ version.label }}</span>
          <span class="text-xs text-fg-4 lg:text-[11px]">
            {{ versionMeta(version, changes.length) }}<template v-if="version.isLatest"> · <span class="text-ok">Latest</span></template>
          </span>
        </span>
        <span
          class="flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap"
          :class="playingId === version.id ? 'text-fg' : 'text-fg-3'"
        >
          <span v-if="playingId === version.id" class="player-eq inline-flex h-[11px] items-end gap-0.5" aria-hidden="true">
            <span /><span /><span />
          </span>
          {{ playingId === version.id ? "Now playing" : `Play ${version.label}` }}
        </span>
      </button>
      <div v-if="changes.length" class="flex flex-col gap-3 pt-0.5 lg:gap-3.5 lg:pt-1" :class="{ 'stream-after': streaming }" :style="after">
        <div v-for="change in changes" :key="change.checkId" class="group flex flex-col gap-1">
          <button
            type="button"
            class="flex items-center gap-3 text-left lg:gap-3.5"
            :aria-label="version ? `Play ${version.label} at ${formatTimestamp(change.afterSeconds)}` : `Go to ${formatTimestamp(change.timeSeconds)}`"
            @click="openChange(change)"
          >
            <span v-if="change.beforeFrameUrl || change.afterFrameUrl" class="flex shrink-0 items-center gap-[5px]">
              <span class="relative h-[54px] w-[30px] overflow-hidden rounded-[4px] bg-hairline opacity-50">
                <img v-if="change.beforeFrameUrl" :src="change.beforeFrameUrl" alt="" loading="lazy" class="absolute inset-0 size-full object-cover" />
              </span>
              <UIcon name="i-lucide-arrow-right" class="size-[11px] text-fg-5" />
              <span class="relative h-[54px] w-[30px] overflow-hidden rounded-[4px] bg-hairline">
                <img v-if="change.afterFrameUrl" :src="change.afterFrameUrl" alt="" loading="lazy" class="absolute inset-0 size-full object-cover" />
              </span>
            </span>
            <span class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="flex flex-wrap items-baseline gap-x-2 text-[13px]">
                <span class="text-fg-4 tabular-nums">{{ formatTimestamp(change.timeSeconds) }}</span>
                <span class="text-fg group-hover:underline group-hover:decoration-fg-5 group-hover:underline-offset-2">{{ change.title }}</span>
                <span v-if="change.missed" class="rounded-[4px] bg-hairline px-1.5 text-[11px] text-fg-3">Couldn't fix</span>
              </span>
              <span v-if="change.reply" class="text-xs text-fg-3">{{ change.reply }}</span>
              <span v-else class="text-xs text-fg-4">No reply</span>
            </span>
          </button>
          <span v-if="change.disputed" class="text-[11px] text-warn">Sent back · in the next batch</span>
          <button
            v-else-if="change.canDispute"
            type="button"
            class="self-start text-[11px] text-fg-4 hover:text-fg lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
            :disabled="disputing === change.checkId"
            @click="emit('dispute', change.checkId)"
          >
            Not fixed? Send it back
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style>
.player-eq > span {
  width: 2.5px;
  height: 11px;
  border-radius: 1px;
  background: var(--av-ok);
  transform-origin: bottom;
  animation: player-eq 0.9s ease-in-out infinite;
}

.player-eq > span:nth-child(2) {
  animation-delay: 0.25s;
}

.player-eq > span:nth-child(3) {
  animation-delay: 0.5s;
}

@keyframes player-eq {
  0%,
  100% {
    transform: scaleY(0.3);
  }

  50% {
    transform: scaleY(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .player-eq > span {
    animation: none;
  }
}
</style>
