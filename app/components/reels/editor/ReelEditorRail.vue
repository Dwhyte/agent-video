<script setup lang="ts">
import { useDisplay } from "vuetify";

import IconifyIcon from "~/components/IconifyIcon.vue";
import type { ReelTimelineController } from "~/composables/useReelTimeline";
import { TIMELINE_FAILURE, TIMELINE_THUMBS } from "~/lib/reels/timelineFixture";

const props = defineProps<{
  timeline: ReelTimelineController;
}>();

const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);

const railMeta = computed(() => {
  if (props.timeline.isRunning.value) {
    return `reading ${props.timeline.runSources.value.length}`;
  }

  if (props.timeline.isFailed.value) {
    return `${TIMELINE_FAILURE.bad.length} of ${props.timeline.runSources.value.length} failed`;
  }

  if (props.timeline.queue.value.length) {
    return `${props.timeline.queue.value.length} queued`;
  }

  return `v${props.timeline.state.version}`;
});

const commitTone = computed(() => {
  if (props.timeline.isRunning.value) {
    return "busy";
  }

  if (props.timeline.commitLabel.value === "Run") {
    return "run";
  }

  if (props.timeline.commitLabel.value === "Apply cut list") {
    return "structure";
  }

  return "idle";
});
</script>

<template>
  <v-navigation-drawer
    v-if="isDesktop"
    permanent
    location="right"
    order="2"
    :width="352"
    class="reel-editor-rail surface-chrome-panel-end"
  >
    <div class="flex h-full min-h-0 flex-col overflow-hidden bg-white">
      <!-- Header -->
      <div
        class="flex h-[52px] shrink-0 items-center gap-2 border-b border-[#e7e7ec] pr-3 pl-2.5"
      >
        <template v-if="timeline.isRunning.value">
          <span
            class="bg-primary ml-1.5 size-[7px] shrink-0 animate-pulse rounded-full"
            aria-hidden="true"
          />
          <h2
            class="text-foreground m-0 text-[13px] font-semibold tracking-tight"
          >
            {{ timeline.railTitle.value }}
          </h2>
        </template>

        <template v-else-if="timeline.isFailed.value">
          <span
            class="ml-1.5 size-[7px] shrink-0 rounded-full bg-[#a8386a]"
            aria-hidden="true"
          />
          <h2
            class="text-foreground m-0 text-[13px] font-semibold tracking-tight"
          >
            Run stopped
          </h2>
        </template>

        <template v-else>
          <h2
            class="text-foreground m-0 ml-1.5 text-[13px] font-semibold tracking-tight"
          >
            Chat
          </h2>
        </template>

        <div class="flex-1" />

        <span class="text-[11px] font-medium text-[#9a9aa6]">
          {{ railMeta }}
        </span>

        <v-btn
          v-if="timeline.isRunning.value"
          variant="outlined"
          rounded="lg"
          density="compact"
          height="24"
          class="text-none shrink-0 border-[#e7e7ec] text-[11px] font-semibold text-[#565662]"
          @click="timeline.skipToResult()"
        >
          Skip to result
        </v-btn>
      </div>

      <!-- Body -->
      <div class="min-h-0 flex-1 overflow-y-auto">
        <!-- Running: Sources -->
        <div
          v-if="timeline.isRunning.value"
          class="flex flex-col gap-2.5 px-3 py-3 pb-4"
        >
          <p class="px-1 text-xs leading-relaxed text-[#565662]">
            {{ timeline.runWhy.value }}
          </p>

          <div
            v-for="source in timeline.runSources.value"
            :key="source.id"
            class="flex items-center gap-2.5 rounded-[10px] border px-2.5 py-2 transition-[background,border-color] duration-300"
            :class="
              source.active
                ? 'border-[#d9d9df] bg-[#fafafa]'
                : 'border-[#f2f2f5] bg-white'
            "
          >
            <div
              class="h-[34px] w-[26px] shrink-0 rounded-[5px] transition-opacity duration-300"
              :style="{
                background: source.thumb,
                opacity: source.done ? 1 : 0.4,
              }"
            />
            <div class="flex min-w-0 flex-1 flex-col gap-0.5">
              <div
                class="truncate text-[12.5px] leading-snug font-medium transition-colors duration-300"
                :class="source.done ? 'text-[#1a1a22]' : 'text-[#9a9aa6]'"
              >
                {{ source.name }}
              </div>
              <div
                class="text-[11px] transition-colors duration-300"
                :class="
                  source.active
                    ? 'text-primary font-semibold'
                    : 'font-normal text-[#9a9aa6]'
                "
              >
                {{ source.status }}
              </div>
            </div>
            <div
              class="grid size-[14px] shrink-0 place-items-center transition-opacity duration-200"
              :class="source.inCut ? 'text-[#1f9d63]' : 'text-[#c9c9d2]'"
              :style="{ opacity: source.done ? 1 : 0 }"
            >
              <IconifyIcon
                :name="source.inCut ? 'lucide:check' : 'lucide:x'"
                class="size-[13px]"
              />
            </div>
          </div>

          <div
            class="rounded-[10px] border border-[#f2f2f5] bg-[#fafafa] px-3 py-2.5 text-[11.5px] leading-relaxed text-[#565662]"
          >
            Watch the lanes. Every take, caption and still lands there as the
            editor commits it.
          </div>
        </div>

        <!-- Failed -->
        <div
          v-else-if="timeline.isFailed.value"
          class="flex flex-col gap-[18px] px-3.5 py-3.5 pb-4"
        >
          <div>
            <div
              class="text-sm leading-snug font-semibold tracking-tight text-[#1a1a22]"
            >
              {{ TIMELINE_FAILURE.title }}
            </div>
            <p class="mt-1.5 text-[12.5px] leading-relaxed text-[#565662]">
              {{ TIMELINE_FAILURE.line }}
            </p>
          </div>

          <div class="flex flex-col gap-2">
            <div
              class="text-[10px] font-bold tracking-[0.09em] text-[#565662] uppercase"
            >
              What it choked on
            </div>
            <div
              v-for="item in timeline.failBad.value"
              :key="item.id"
              class="flex items-start gap-2.5 rounded-[10px] border p-2.5"
              :class="
                timeline.state.failDrop.includes(item.id)
                  ? 'border-[#e7e7ec] bg-[#fcfcfd]'
                  : 'border-[#f2dae4] bg-[#fffafc]'
              "
            >
              <div
                class="h-10 w-[30px] shrink-0 rounded-md"
                :style="{
                  background: TIMELINE_THUMBS[item.id],
                  opacity: timeline.state.failDrop.includes(item.id)
                    ? 0.25
                    : 0.6,
                }"
              />
              <div class="flex min-w-0 flex-1 flex-col gap-1">
                <div
                  class="truncate text-[12.5px] leading-snug font-semibold"
                  :class="
                    timeline.state.failDrop.includes(item.id)
                      ? 'text-[#b0b0ba] line-through'
                      : 'text-[#1a1a22]'
                  "
                >
                  {{ item.clip?.caption }}
                </div>
                <div class="text-[10px] text-[#b0b0ba] tabular-nums">
                  {{ item.clip?.file }}
                </div>
                <div class="text-[11.5px] leading-snug text-[#565662]">
                  {{ item.why }}
                </div>
              </div>
              <v-btn
                variant="outlined"
                rounded="lg"
                density="compact"
                height="26"
                class="text-none shrink-0 text-[11px] font-semibold"
                :class="
                  timeline.state.failDrop.includes(item.id)
                    ? 'border-[#cfe7db] bg-[#eaf6ef] text-[#157a4c]'
                    : 'border-[#ececed] bg-white text-[#565662]'
                "
                @click="timeline.toggleFailDrop(item.id)"
              >
                {{
                  timeline.state.failDrop.includes(item.id)
                    ? "Put back"
                    : "Leave out"
                }}
              </v-btn>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <div class="flex items-center gap-2">
              <div
                class="text-[10px] font-bold tracking-[0.09em] text-[#565662] uppercase"
              >
                Read cleanly
              </div>
              <span
                class="rounded-[5px] bg-[#f2f2f5] px-1.5 py-px text-[10px] font-semibold text-[#9a9aa6]"
              >
                {{ timeline.failKeepers.value.length }} of
                {{ timeline.runSources.value.length }}
              </span>
            </div>
            <div
              v-for="clip in timeline.failKeepers.value"
              :key="clip.id"
              class="flex items-center gap-2 rounded-[9px] bg-[#fcfcfd] px-2.5 py-1.5"
            >
              <div
                class="h-[30px] w-[22px] shrink-0 rounded-[5px] opacity-50"
                :style="{ background: TIMELINE_THUMBS[clip.id] }"
              />
              <div class="min-w-0 flex-1 truncate text-xs text-[#565662]">
                {{ clip.caption }}
              </div>
              <IconifyIcon
                name="lucide:check"
                class="size-[13px] shrink-0 text-[#1f9d63]"
              />
            </div>
          </div>

          <div
            v-if="timeline.state.version > 0"
            class="flex gap-2 rounded-lg px-3 py-2.5 text-[11.5px] leading-relaxed text-[#565662]"
          >
            <IconifyIcon
              name="lucide:info"
              class="mt-px size-[15px] shrink-0"
            />
            <span>
              v{{ timeline.state.version }} is untouched and still playing on
              the frame. A failed run never replaces what already landed.
            </span>
          </div>
        </div>

        <!-- Chat (idle) — content TBD -->
        <div v-else class="min-h-0 flex-1" aria-label="Chat" />
      </div>

      <!-- Footer -->
      <div class="shrink-0 border-t border-[#e7e7ec] p-3">
        <template v-if="timeline.isFailed.value">
          <p class="mb-2 text-[11px] leading-snug text-[#9a9aa6]">
            {{ timeline.recoverHint.value }}
          </p>
          <div class="flex gap-2">
            <v-btn
              rounded="lg"
              density="comfortable"
              height="34"
              class="text-none flex-1 bg-primary text-[12.5px] font-semibold text-white shadow-sm"
              @click="timeline.onRecover()"
            >
              {{ timeline.recoverLabel.value }}
            </v-btn>
            <v-btn
              variant="outlined"
              rounded="lg"
              density="comfortable"
              height="34"
              class="text-none shrink-0 border-[#e7e7ec] bg-white px-3 text-[12.5px] font-semibold text-[#565662]"
              @click="timeline.onKeepVersion()"
            >
              {{
                timeline.state.version > 0
                  ? `Keep v${timeline.state.version}`
                  : "Pick new files"
              }}
            </v-btn>
          </div>
        </template>

        <template v-else>
          <div
            v-if="timeline.queue.value.length"
            class="mb-2.5 flex flex-col gap-1.5"
          >
            <div
              class="text-[10px] font-bold tracking-[0.09em] text-[#565662] uppercase"
            >
              Queued
            </div>
            <div
              v-for="item in timeline.queue.value"
              :key="`${item.tag}-${item.text}`"
              class="flex items-start gap-2 rounded-[10px] border px-2.5 py-2"
              :class="
                item.tag === 'Structure'
                  ? 'border-[#e7e7ec] bg-[#fcfcfd]'
                  : 'border-[#d9d9df] bg-[#fafafa]'
              "
            >
              <span
                class="shrink-0 rounded-[5px] bg-[#f2f2f5] px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase"
                :class="
                  item.tag === 'Structure' ? 'text-[#565662]' : 'text-primary'
                "
              >
                {{ item.tag }}
              </span>
              <div class="min-w-0 flex-1 text-xs leading-snug text-[#1a1a22]">
                {{ item.text }}
              </div>
              <v-btn
                icon
                variant="text"
                density="compact"
                size="x-small"
                class="shrink-0 text-[#9a9aa6]"
                aria-label="Remove"
                @click="timeline.removeQueueItem(item)"
              >
                <IconifyIcon name="lucide:x" class="size-3" />
              </v-btn>
            </div>
          </div>

          <div
            v-if="timeline.casualtyText.value"
            class="mb-2.5 flex gap-2 rounded-[10px] bg-[#fdf4e7] px-3 py-2.5 text-[#8a5c0f]"
          >
            <IconifyIcon
              name="lucide:alert-triangle"
              class="mt-px size-[15px] shrink-0"
            />
            <p class="text-[11.5px] leading-relaxed">
              {{ timeline.casualtyText.value }}
            </p>
          </div>

          <div
            class="flex flex-col gap-2 rounded-[11px] border border-[#e7e7ec] bg-[#fcfcfd] px-2.5 py-[9px]"
          >
            <input
              v-model="timeline.state.composer"
              type="text"
              placeholder="Rebuild: problem first, demo, CTA last…"
              class="w-full border-0 bg-transparent px-0 py-0.5 text-[12.5px] text-[#1a1a22] outline-none placeholder:text-[#9a9aa6]"
              :disabled="timeline.isRunning.value"
            />
            <div class="flex items-center gap-2">
              <p class="flex-1 text-[11px] leading-snug text-[#9a9aa6]">
                {{ timeline.runHint.value }}
              </p>
              <v-btn
                variant="flat"
                rounded="lg"
                density="compact"
                height="32"
                class="reel-rail-commit text-none shrink-0 whitespace-nowrap"
                :class="`reel-rail-commit--${commitTone}`"
                :disabled="timeline.isRunning.value"
                @click="timeline.onCommit()"
              >
                {{ timeline.commitLabel.value }}
              </v-btn>
            </div>
          </div>
        </template>
      </div>
    </div>
  </v-navigation-drawer>
</template>
