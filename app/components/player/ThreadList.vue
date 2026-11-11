<script setup lang="ts">
import ThreadAgentReply from "~/components/player/ThreadAgentReply.vue";
import ThreadNoteBubble from "~/components/player/ThreadNoteBubble.vue";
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

function pin(): void {
  const el = scroller.value;

  if (el) {
    el.scrollTop = el.scrollHeight;
  }
}

// Keep the newest message in view as the agent's calls land.
watch(
  () => props.items,
  () => nextTick(pin),
  { deep: true },
);
onMounted(() => nextTick(pin));

function top(): void {
  scroller.value?.scrollTo({ top: 0, behavior: "smooth" });
}

defineExpose({ pin, top });
</script>

<template>
  <div ref="scroller" class="thread-scroll min-h-0 flex-1 overflow-y-auto">
    <div class="mx-auto flex max-w-[760px] flex-col gap-2.5 px-3.5 pt-1 pb-2 lg:gap-3.5 lg:px-7 lg:pt-[18px] lg:pb-3.5">
      <slot />
      <p v-if="items.length === 0 && !$slots.default" class="py-6 text-center text-xs text-[#737373]">
        Add a note at any moment. Notes go to your agent together when you send them.
      </p>
      <template v-for="item in items" :key="item.id">
        <div v-if="item.kind === 'divider'" class="flex items-center gap-2.5">
          <span class="h-px flex-1 bg-[#1a1a1a]" />
          <span class="text-[11px] text-[#525252]">{{ item.label }}</span>
          <span class="h-px flex-1 bg-[#1a1a1a]" />
        </div>
        <ThreadNoteBubble v-else-if="item.kind === 'notes'" :label="item.label" :notes="item.notes" @seek="emit('seek', $event)" />
        <ThreadAgentReply
          v-else-if="item.kind === 'reply'"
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
        <ThreadWorkingCard
          v-else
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
</style>
