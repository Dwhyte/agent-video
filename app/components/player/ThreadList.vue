<script setup lang="ts">
import ThreadAgentReply from "~/components/player/ThreadAgentReply.vue";
import ThreadNoteBubble from "~/components/player/ThreadNoteBubble.vue";
import ThreadThinking from "~/components/player/ThreadThinking.vue";
import ThreadWorkingCard from "~/components/player/ThreadWorkingCard.vue";
import type { ThreadItem } from "~/features/review/player";

const props = defineProps<{
  items: ThreadItem[];
  playingId: string | null;
  disputing: string | null;
  retrying: boolean;
}>();

const emit = defineEmits<{
  play: [takeId: string];
  playAt: [takeId: string, seconds: number];
  seek: [seconds: number];
  dispute: [checkId: string];
  copy: [prompt: string, agentKind: string];
  retry: [sourceTakeId: string];
}>();

const scroller = ref<HTMLElement | null>(null);
const content = ref<HTMLElement | null>(null);

/**
 * Like a chat app: a note you just sent scrolls up to the top of the thread, with room below
 * for the agent's reply. Older messages stay above it. Otherwise new content keeps the bottom
 * in view, but only if you were already reading there.
 */
const ANCHOR_GAP = 12;
const anchorId = ref<string | null>(null);

// Messages that arrive while you're here fade in; the history on first load just appears.
const fading = ref(new Map<string, number>());
let settled = false;
const spacer = ref(0);

function itemEl(id: string): HTMLElement | null {
  return content.value?.querySelector<HTMLElement>(`[data-thread-id="${CSS.escape(id)}"]`) ?? null;
}

function pin(): void {
  const el = scroller.value;

  if (el) {
    el.scrollTop = el.scrollHeight;
  }
}

/** Blank space after the last message, just enough to let the anchored note reach the top. */
function fitSpacer(): void {
  const el = scroller.value;
  const target = anchorId.value ? itemEl(anchorId.value) : null;

  if (!el || !content.value || !target) {
    spacer.value = 0;
    return;
  }

  const contentBottom = content.value.offsetTop + content.value.offsetHeight;
  const below = contentBottom - target.offsetTop;
  spacer.value = Math.max(0, el.clientHeight - below - ANCHOR_GAP);
}

// After a send the thread moves first and fast, then the new note fades in at the top.
// Our own animation (the browser's smooth scroll can't be timed); scrolling yourself stops it.
const SEND_GLIDE_MS = 280;
const GLIDE_MAX_PX = 600;
let glideFrame = 0;

function stopGlide(): void {
  cancelAnimationFrame(glideFrame);
  glideFrame = 0;
}

function glideTo(el: HTMLElement, top: number): void {
  stopGlide();

  const end = Math.min(top, el.scrollHeight - el.clientHeight);

  if (Math.abs(end - el.scrollTop) < 1 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.scrollTop = end;
    return;
  }

  // From far up the thread, skip most of the way at once and glide only the last stretch.
  if (Math.abs(end - el.scrollTop) > GLIDE_MAX_PX) {
    el.scrollTop = end - Math.sign(end - el.scrollTop) * GLIDE_MAX_PX;
  }

  const start = el.scrollTop;
  const distance = end - start;
  const began = performance.now();
  const ease = (t: number): number => 1 - (1 - t) ** 3;
  const step = (now: number): void => {
    const t = Math.min(1, (now - began) / SEND_GLIDE_MS);
    el.scrollTop = start + distance * ease(t);
    glideFrame = t < 1 ? requestAnimationFrame(step) : 0;
  };

  glideFrame = requestAnimationFrame(step);
}

onBeforeUnmount(stopGlide);

async function anchorTo(id: string, smooth: boolean): Promise<void> {
  anchorId.value = id;
  await nextTick();
  fitSpacer();
  await nextTick();
  const target = itemEl(id);

  if (scroller.value && target) {
    const top = Math.max(0, target.offsetTop - ANCHOR_GAP);

    if (smooth) {
      glideTo(scroller.value, top);
    } else {
      scroller.value.scrollTop = top;
    }
  }
}

watch(
  () => props.items,
  (items, previous) => {
    const el = scroller.value;
    const nearBottom = el ? el.scrollHeight - el.scrollTop - el.clientHeight < 80 : true;
    const before = new Set((previous ?? []).map((item) => item.id));
    const kinds = new Map((previous ?? []).map((item) => [item.id, item.kind]));

    const fresh = items.filter((item) => item.kind === "notes" && !before.has(item.id));
    // The first load can bring many rounds at once; that's history, not a send.
    const newest = previous && (previous.length > 0 || fresh.length === 1) ? fresh.at(-1) : undefined;
    const anchorGone = Boolean(anchorId.value) && !items.some((item) => item.id === anchorId.value);
    const replacing = Boolean(newest) && anchorGone && Boolean(anchorId.value?.startsWith("pending-"));

    // Loading finished: the answer replaces the thinking line as is. Only the send itself animates.
    const answering = (previous ?? []).some((item) => item.kind === "thinking");

    if (settled && !answering) {
      // New ids, plus a working card that just turned into the delivered message.
      const arrived = items.filter((item) => kinds.get(item.id) !== item.kind).map((item) => item.id);

      if (arrived.length) {
        // After a send, the old messages clear out first; then the new ones fade in, one after another.
        const wait = newest && !replacing ? SEND_GLIDE_MS : 0;
        const next = new Map(fading.value);
        arrived.forEach((id, index) => next.set(id, wait + index * 90));
        fading.value = next;
      }
    }

    if (!settled && !anchorId.value && (previous?.length ?? 0) === 0 && items.length > 0) {
      landOnLatest();
      return;
    }

    if (newest) {
      // The saved copy replaced the on-screen stand-in: same message, so hold still.
      if (replacing) {
        // It was already on screen; don't fade the same words in twice.
        fading.value.delete(newest.id);
        anchorId.value = newest.id;
        nextTick(fitSpacer);
        return;
      }

      // A note just went out (sent straight away, or the batch tray's Send): lift it to the top.
      void anchorTo(newest.id, true);
      return;
    }

    if (anchorGone) {
      const latest = [...items].reverse().find((item) => item.kind === "notes");
      anchorId.value = latest?.id ?? null;
    }

    nextTick(() => {
      if (anchorId.value) {
        fitSpacer();
      } else if (nearBottom) {
        pin();
      }
    });
  },
  { deep: true },
);
function lastNoteId(items: ThreadItem[]): string | null {
  return [...items].reverse().find((item) => item.kind === "notes")?.id ?? null;
}

/** On open (or refresh), land with the latest notes at the top, like right after sending them. */
function landOnLatest(): void {
  const id = lastNoteId(props.items);

  if (id) {
    void anchorTo(id, false);
  } else {
    nextTick(pin);
  }
}

// Late layout (fonts, thumbnails) shifts things on first paint; keep the landing spot until settled.
let contentObserver: ResizeObserver | null = null;

onMounted(() => {
  landOnLatest();

  if (content.value) {
    contentObserver = new ResizeObserver(() => {
      if (!anchorId.value) {
        return;
      }

      fitSpacer();

      if (!settled) {
        const target = itemEl(anchorId.value);

        if (scroller.value && target) {
          scroller.value.scrollTop = Math.max(0, target.offsetTop - ANCHOR_GAP);
        }
      }
    });
    contentObserver.observe(content.value);
  }

  window.setTimeout(() => {
    settled = true;
  }, 400);
});
onBeforeUnmount(() => contentObserver?.disconnect());

function top(): void {
  scroller.value?.scrollTo({ top: 0, behavior: "smooth" });
}

defineExpose({ pin, top });
</script>

<template>
  <div ref="scroller" class="thread-scroll relative min-h-0 flex-1 overflow-y-auto" @wheel.passive="stopGlide" @touchstart.passive="stopGlide">
    <div ref="content" class="mx-auto flex max-w-[760px] flex-col gap-5 px-3.5 pt-1 pb-2 lg:gap-6 lg:px-5 lg:pt-[18px] lg:pb-3.5">
      <slot />
      <p v-if="items.length === 0 && !$slots.default" class="py-6 text-center text-xs text-[#737373]">
        Add a note at any moment. Notes go to your agent together when you send them.
      </p>
      <template v-for="item in items" :key="item.id">
        <div v-if="item.kind === 'divider'" class="flex items-center gap-2.5" :class="{ 'thread-in': fading.has(item.id) }" :style="fading.has(item.id) ? { animationDelay: `${fading.get(item.id)}ms` } : undefined">
          <span class="h-px flex-1 bg-[#1a1a1a]" />
          <span class="text-[11px] text-[#525252]">{{ item.label }}</span>
          <span class="h-px flex-1 bg-[#1a1a1a]" />
        </div>
        <ThreadNoteBubble v-else-if="item.kind === 'notes'" :data-thread-id="item.id" :class="{ 'thread-in': fading.has(item.id) }" :style="fading.has(item.id) ? { animationDelay: `${fading.get(item.id)}ms` } : undefined" :label="item.label" :notes="item.notes" @seek="emit('seek', $event)" />
        <ThreadAgentReply
          v-else-if="item.kind === 'reply'"
          :class="{ 'thread-in': fading.has(item.id) }" :style="fading.has(item.id) ? { animationDelay: `${fading.get(item.id)}ms` } : undefined"
          :agent="item.agent"
          :when="item.when"
          :text="item.text"
          :version="item.version"
          :changes="item.changes"
          :playing-id="playingId"
          :disputing="disputing"
          @play="emit('play', $event)"
          @play-at="(takeId, seconds) => emit('playAt', takeId, seconds)"
          @seek="emit('seek', $event)"
          @dispute="emit('dispute', $event)"
        />
        <ThreadThinking
          v-else-if="item.kind === 'thinking'"
          :class="{ 'thread-in': fading.has(item.id) }"
          :style="fading.has(item.id) ? { animationDelay: `${fading.get(item.id)}ms` } : undefined"
          :label="item.label"
        />
        <ThreadWorkingCard
          v-else-if="item.kind === 'live'"
          :class="{ 'thread-in': fading.has(item.id) }" :style="fading.has(item.id) ? { animationDelay: `${fading.get(item.id)}ms` } : undefined"
          :agent="item.agent"
          :status="item.status"
          :target-label="item.targetLabel"
          :started="item.started"
          :can-copy="Boolean(item.handoffPrompt)"
          :retrying="retrying"
          @copy="item.handoffPrompt && emit('copy', item.handoffPrompt, item.agent.kind)"
          @retry="emit('retry', item.sourceTakeId)"
          @seek="emit('seek', $event)"
        />
      </template>
    </div>
    <!-- Room under a just-sent note so it can sit at the top while the reply comes in. -->
    <div aria-hidden="true" :style="{ height: `${spacer}px` }" />
  </div>
</template>

<style>
.thread-scroll {
  scrollbar-width: none;
}

@media (min-width: 1024px) {
  .thread-scroll {
    -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 56px), transparent);
    mask-image: linear-gradient(to bottom, #000 calc(100% - 56px), transparent);
  }
}

.thread-in {
  animation: thread-in 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
}

@keyframes thread-in {
  from {
    opacity: 0;
    transform: translateY(16px);
    filter: blur(3px);
  }
  to {
    opacity: 1;
    transform: none;
    filter: none;
  }
}

@keyframes thread-fade {
  from {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .thread-in {
    animation-name: thread-fade;
    animation-duration: 0.2s;
  }
}
</style>
