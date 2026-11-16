<script setup lang="ts">
import { formatTimestamp } from "~/lib/mediaPreview";

export type ComposerScope = "moment" | "reel";

const props = defineProps<{
  /** Playhead the note will be pinned to. */
  time: number;
  /** batch: notes wait in Next batch. immediate: each note goes on its own. */
  sendMode: "batch" | "immediate";
  busy: boolean;
  compact: boolean;
  agentName: string;
  /** False until an agent is picked: notes still save, they just can't go out. */
  canSend?: boolean;
}>();

const emit = defineEmits<{
  submit: [payload: { text: string; scope: ComposerScope; now: boolean }];
  "update:sendMode": [mode: "batch" | "immediate"];
  focus: [];
}>();

const draft = defineModel<string>("draft", { default: "" });
/**
 * A note is pinned to the playhead (the time chip) unless you clear the chip: then it's about
 * the whole reel, and a clock button pins it again.
 */
const scope = ref<ComposerScope>("moment");
const at = computed(() => formatTimestamp(props.time));
const hasText = computed(() => draft.value.trim().length > 0);
const batch = computed(() => props.sendMode === "batch");
const showNow = computed(() => props.canSend !== false && scope.value === "reel" && batch.value && hasText.value);
const placeholder = computed(() => {
  if (scope.value === "reel") {
    return props.compact ? "Change for the whole reel…" : "What should change across the reel?";
  }

  return props.compact ? "Note on this moment…" : "What should change here?";
});

// The send button says what it does: + adds to the batch, ↑ goes to the agent now.
const sendLabel = computed(() => (batch.value ? "Add to next batch" : `Send to ${props.agentName}`));
const sendIcon = computed(() => {
  if (props.busy) {
    return "i-lucide-loader-circle";
  }

  return batch.value ? "i-lucide-plus" : "i-lucide-arrow-up";
});
const modeLabel = computed(() => (batch.value ? "Batching notes" : "Sending right away"));

const menuUi = {
  content: "min-w-[220px] rounded-chrome-menu bg-well p-1.5 shadow-[inset_0_0_0_1px_var(--av-line),0_16px_40px_rgba(0,0,0,0.6)] ring-0",
  viewport: "divide-y-0",
  group: "p-0",
  item: "chrome-menu-item rounded-chrome text-fg data-highlighted:bg-hairline before:rounded-chrome",
  itemLabel: "text-[13px] font-medium text-fg",
  itemDescription: "text-xs text-fg-4",
  itemLeadingIcon: "size-3.5 text-fg-3",
  itemTrailingIcon: "size-3.5 text-fg",
};

const modeItems = computed(() => [
  [
    {
      label: "Batch notes",
      description: "Send them together",
      icon: "i-lucide-layers",
      trailingIcon: batch.value ? "i-lucide-check" : undefined,
      onSelect: () => emit("update:sendMode", "batch"),
    },
    {
      label: "Send right away",
      description: "Each note goes on its own",
      icon: "i-lucide-zap",
      trailingIcon: batch.value ? undefined : "i-lucide-check",
      onSelect: () => emit("update:sendMode", "immediate"),
    },
  ],
]);

function submit(now = false): void {
  const text = draft.value.trim();

  if (!text || props.busy) {
    return;
  }

  emit("submit", { text, scope: scope.value, now });
}

function setScope(next: ComposerScope): void {
  scope.value = next;
}

defineExpose({ setScope });
</script>

<template>
  <!-- Phone: time chip, field, send. -->
  <div v-if="compact" class="px-3 pb-[max(24px,env(safe-area-inset-bottom))]">
    <form class="flex items-center gap-2 rounded-control bg-subtle py-2 pr-2 pl-2" @submit.prevent="submit()">
      <span v-if="scope === 'moment'" class="flex h-7 shrink-0 items-center gap-1 rounded-chrome bg-line pr-2.5 pl-1 text-xs font-semibold text-fg tabular-nums">
        <button
          type="button"
          class="relative flex size-5 items-center justify-center rounded-[6px] text-fg-3 before:absolute before:-inset-2 before:content-['']"
          :aria-label="`Unpin from ${at}: note on the whole reel`"
          @click="setScope('reel')"
        >
          <UIcon name="i-lucide-x" class="size-3.5" />
        </button>
        {{ at }}
      </span>
      <button
        v-else
        type="button"
        class="relative flex size-7 shrink-0 items-center justify-center rounded-chrome text-fg-3 before:absolute before:-inset-1.5 before:content-['']"
        :aria-label="`Pin to ${at}`"
        @click="setScope('moment')"
      >
        <UIcon name="i-lucide-clock" class="size-4" />
      </button>
      <input
        v-model="draft"
        :placeholder="placeholder"
        enterkeyhint="send"
        class="min-w-0 flex-1 bg-transparent p-0 text-base text-fg outline-none placeholder:text-fg-4"
        @focus="emit('focus')"
      />
      <button
        v-if="showNow"
        type="button"
        aria-label="Send now, skip the batch"
        class="relative flex size-8 shrink-0 items-center justify-center rounded-full text-fg-2 shadow-[inset_0_0_0_1px_var(--av-line-strong)] before:absolute before:-inset-1.5 before:content-['']"
        @click="submit(true)"
      >
        <UIcon name="i-lucide-zap" class="size-3.5" />
      </button>
      <button
        type="submit"
        :aria-label="sendLabel"
        class="relative flex size-8 shrink-0 items-center justify-center rounded-full transition-colors before:absolute before:-inset-1.5 before:content-['']"
        :class="hasText ? 'bg-primary text-white' : 'bg-line text-fg-4'"
      >
        <UIcon :name="sendIcon" class="size-4" :class="busy ? 'animate-spin' : ''" />
      </button>
    </form>
  </div>

  <!-- Desktop: the time chip on top, then the field with its few icons and Send on one line. -->
  <form
    v-else
    class="flex flex-col gap-1.5 rounded-[18px] bg-subtle p-2.5 transition-[background-color,box-shadow] duration-200 focus-within:bg-hairline focus-within:shadow-[inset_0_0_0_1px_var(--av-line-2)]"
    @submit.prevent="submit()"
  >
    <div v-if="scope === 'moment'" class="flex">
      <span class="flex h-7 items-center gap-1 rounded-chrome bg-line pr-2.5 pl-1 text-xs font-medium whitespace-nowrap text-fg tabular-nums">
        <UTooltip text="Note on the whole reel instead" :content="{ side: 'top', align: 'start' }">
          <button
            type="button"
            class="flex size-5 items-center justify-center rounded-[6px] text-fg-3 transition-colors hover:bg-line-strong hover:text-fg"
            :aria-label="`Unpin from ${at}: note on the whole reel`"
            @click="setScope('reel')"
          >
            <UIcon name="i-lucide-x" class="size-3.5" />
          </button>
        </UTooltip>
        Timestamp: {{ at }}
      </span>
    </div>
    <div class="flex min-w-0 items-center gap-0.5">
      <input
        v-model="draft"
        :placeholder="placeholder"
        class="min-w-0 flex-1 bg-transparent px-1.5 py-1.5 text-[13px] text-fg outline-none placeholder:text-fg-4"
        @focus="emit('focus')"
      />
      <UTooltip v-if="scope === 'reel'" :text="`Pin to ${at}`" :content="{ side: 'top' }">
        <button
          type="button"
          class="flex size-7 shrink-0 items-center justify-center rounded-chrome text-fg-3 transition-colors hover:bg-line hover:text-fg"
          :aria-label="`Pin to ${at}`"
          @click="setScope('moment')"
        >
          <UIcon name="i-lucide-clock" class="size-3.5" />
        </button>
      </UTooltip>
      <UDropdownMenu :items="modeItems" :content="{ align: 'end', side: 'top', sideOffset: 6 }" :ui="menuUi">
        <button
          type="button"
          class="flex size-7 shrink-0 items-center justify-center rounded-chrome text-fg-3 transition-colors hover:bg-line hover:text-fg data-[state=open]:bg-line data-[state=open]:text-fg"
          :aria-label="`${modeLabel}. Change how notes are sent`"
          :title="modeLabel"
        >
          <UIcon :name="batch ? 'i-lucide-layers' : 'i-lucide-zap'" class="size-3.5" />
        </button>
      </UDropdownMenu>
      <UTooltip v-if="showNow" text="Send now, skip the batch" :content="{ side: 'top' }">
        <button
          type="button"
          class="flex size-7 shrink-0 items-center justify-center rounded-chrome text-fg-2 transition-colors hover:bg-line hover:text-fg"
          aria-label="Send now, skip the batch"
          @click="submit(true)"
        >
          <UIcon name="i-lucide-send" class="size-3.5" />
        </button>
      </UTooltip>
      <UTooltip :text="sendLabel" :content="{ side: 'top', align: 'end' }">
        <button
          type="submit"
          :aria-label="sendLabel"
          class="ml-0.5 flex size-7 shrink-0 items-center justify-center rounded-full transition-colors"
          :class="hasText ? 'bg-primary text-white' : 'bg-line text-fg-4'"
        >
          <UIcon :name="sendIcon" class="size-4" :class="busy ? 'animate-spin' : ''" />
        </button>
      </UTooltip>
    </div>
  </form>
</template>
