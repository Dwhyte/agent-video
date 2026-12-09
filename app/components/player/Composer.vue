<script setup lang="ts">
import { formatTimestamp } from "~/lib/mediaPreview";

export type ComposerScope = "moment" | "reel";

const props = withDefaults(
  defineProps<{
    /** Playhead the note will be pinned to. */
    time: number;
    /** batch: notes wait in Next batch. immediate: each note goes on its own. */
    sendMode: "batch" | "immediate";
    busy: boolean;
    disabled?: boolean;
    /**
     * desktop: the panel composer. bar: phone, sheet closed (one dark row: × 0:06, field, +).
     * sheet: phone, sheet open (× Timestamp: 0:06 row, then field, batch toggle, +).
     */
    variant?: "desktop" | "bar" | "sheet";
    agentName: string;
    /** False until an agent is picked: notes still save, they just can't go out. */
    canSend?: boolean;
    /** Says why the field is off, in place of the default "Notes available when…". */
    disabledText?: string;
  }>(),
  { variant: "desktop", canSend: true },
);

const emit = defineEmits<{
  submit: [payload: { text: string; scope: ComposerScope; now: boolean }];
  "update:sendMode": [mode: "batch" | "immediate"];
  focus: [];
}>();

const draft = defineModel<string>("draft", { default: "" });
/**
 * A note is pinned to the playhead (the time chip) unless you clear the chip: then it's about
 * the whole reel, and a clock button pins it again. A model so the phone's two composers agree.
 */
const scope = defineModel<ComposerScope>("scope", { default: "moment" });
const at = computed(() => formatTimestamp(props.time));
const hasText = computed(() => draft.value.trim().length > 0);
const batch = computed(() => props.sendMode === "batch");
const phone = computed(() => props.variant !== "desktop");
const showNow = computed(() => props.canSend !== false && scope.value === "reel" && batch.value && hasText.value);
const placeholder = computed(() => {
  if (props.disabled) return props.disabledText ?? "Notes open when the video is ready";

  if (phone.value) {
    return scope.value === "reel" ? "Change for the whole reel…" : "Note on this moment…";
  }

  return scope.value === "reel" ? "What should change across the reel?" : "What should change here?";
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

  if (!text || props.busy || props.disabled) {
    return;
  }

  emit("submit", { text, scope: scope.value, now });
}

function setScope(next: ComposerScope): void {
  scope.value = next;
}

function toggleMode(): void {
  emit("update:sendMode", batch.value ? "immediate" : "batch");
}

defineExpose({ setScope });
</script>

<template>
  <!-- Phone, sheet closed: one row below the video. -->
  <form
    v-if="variant === 'bar'"
    class="flex items-center gap-1.5 rounded-composer bg-[var(--av-rv-bar-field)] p-1.5 shadow-[inset_0_0_0_1px_var(--av-rv-bar-ring)] focus-within:shadow-[inset_0_0_0_1px_var(--av-rv-bar-ring-on)]"
    @submit.prevent="submit()"
  >
    <button
      v-if="!disabled && scope === 'moment'"
      type="button"
      aria-label="Note on the whole reel instead"
      class="flex h-8 shrink-0 items-center gap-[5px] rounded-chrome bg-[var(--av-rv-bar-pin)] pr-2.5 pl-2 text-[13px] font-semibold text-[var(--av-rv-bar-fg)] tabular-nums"
      @click="setScope('reel')"
    >
      <UIcon name="i-lucide-x" class="size-[13px] text-[var(--av-rv-bar-sub)]" />
      {{ at }}
    </button>
    <button
      v-else-if="!disabled"
      type="button"
      aria-label="Pin to this moment"
      class="flex h-8 w-9 shrink-0 items-center justify-center rounded-chrome text-[var(--av-rv-bar-sub)]"
      @click="setScope('moment')"
    >
      <UIcon name="i-lucide-clock" class="size-[15px]" />
    </button>
    <input
      v-model="draft"
      :disabled="disabled"
      :placeholder="placeholder"
      enterkeyhint="send"
      class="h-10 min-w-0 flex-1 bg-transparent text-[var(--av-rv-bar-fg)] outline-none placeholder:text-[var(--av-rv-bar-hint)] disabled:cursor-not-allowed"
      :class="disabled ? 'truncate px-2.5 text-sm' : 'px-1 text-base'"
      @focus="emit('focus')"
    />
    <button
      type="submit"
      :disabled="disabled || busy || !hasText"
      :aria-label="sendLabel"
      class="flex size-9 shrink-0 items-center justify-center rounded-full transition-colors"
      :class="hasText && !disabled ? 'bg-[#0011ff] text-white' : 'bg-[var(--av-rv-bar-dis)] text-[var(--av-rv-bar-dis-fg)]'"
    >
      <UIcon :name="sendIcon" class="size-[18px]" :class="busy ? 'animate-spin' : ''" />
    </button>
  </form>

  <!-- Phone, sheet open: the timestamp row on top, then the field, batch toggle and +. -->
  <form
    v-else-if="variant === 'sheet'"
    class="flex flex-col gap-1 rounded-[18px] bg-[var(--av-rv-btn)] px-2.5 pt-2.5 pb-2 focus-within:shadow-[inset_0_0_0_1px_var(--av-rv-ring)]"
    @submit.prevent="submit()"
  >
    <div v-if="!disabled" class="flex">
      <button
        v-if="scope === 'moment'"
        type="button"
        :disabled="disabled"
        aria-label="Note on the whole reel instead"
        class="flex h-8 items-center gap-1.5 rounded-chrome bg-[var(--av-rv-press)] pr-2.5 pl-2 text-[13px] font-medium whitespace-nowrap text-fg tabular-nums"
        @click="setScope('reel')"
      >
        <UIcon name="i-lucide-x" class="size-3.5 text-fg-3" />
        Timestamp: {{ at }}
      </button>
      <button
        v-else
        type="button"
        :disabled="disabled"
        aria-label="Pin to this moment"
        class="flex h-8 items-center gap-1.5 rounded-chrome pr-2.5 pl-2 text-[13px] font-medium whitespace-nowrap text-fg-3 shadow-[inset_0_0_0_1px_var(--av-hairline)]"
        @click="setScope('moment')"
      >
        <UIcon name="i-lucide-clock" class="size-3.5" />
        Whole reel · pin to {{ at }}
      </button>
    </div>
    <div class="flex items-center gap-1">
      <input
        v-model="draft"
        :disabled="disabled"
        :placeholder="placeholder"
        enterkeyhint="send"
        class="h-11 min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-[var(--av-rv-bar-hint)] disabled:cursor-not-allowed"
        :class="disabled ? 'truncate px-1.5 text-sm' : 'px-1 text-base'"
        @focus="emit('focus')"
      />
      <button
        v-if="!disabled"
        type="button"
        :aria-label="modeLabel"
        class="flex size-10 shrink-0 items-center justify-center rounded-[10px] text-fg-3 active:bg-[var(--av-rv-press)]"
        @click="toggleMode"
      >
        <UIcon :name="batch ? 'i-lucide-layers' : 'i-lucide-zap'" class="size-[18px]" />
      </button>
      <button
        type="submit"
        :disabled="disabled || busy || !hasText"
        :aria-label="sendLabel"
        class="flex size-9 shrink-0 items-center justify-center rounded-full transition-colors"
        :class="hasText && !disabled ? 'bg-[#0011ff] text-white' : 'bg-[var(--av-rv-dis)] text-[var(--av-rv-dis-fg)]'"
      >
        <UIcon :name="sendIcon" class="size-[18px]" :class="busy ? 'animate-spin' : ''" />
      </button>
    </div>
  </form>

  <!-- Desktop: the time chip on top, then the field with its few icons and Send on one line. -->
  <form
    v-else
    class="flex flex-col gap-1.5 rounded-composer bg-subtle p-2.5 transition-[background-color,box-shadow] duration-200 focus-within:bg-hairline focus-within:shadow-[inset_0_0_0_1px_var(--av-line-2)]"
    @submit.prevent="submit()"
  >
    <div v-if="!disabled && scope === 'moment'" class="flex">
      <span class="flex h-7 items-center gap-1 rounded-chrome bg-line pr-2.5 pl-1 text-xs font-medium whitespace-nowrap text-fg tabular-nums">
        <UTooltip text="Note on the whole reel instead" :content="{ side: 'top', align: 'start' }">
          <button
            type="button"
            :disabled="disabled"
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
        :disabled="disabled"
        :placeholder="placeholder"
        class="min-w-0 flex-1 truncate bg-transparent px-1.5 py-1.5 text-sm text-fg outline-none placeholder:text-fg-4 disabled:cursor-not-allowed"
        @focus="emit('focus')"
      />
      <UTooltip v-if="!disabled && scope === 'reel'" :text="`Pin to ${at}`" :content="{ side: 'top' }">
        <button
          type="button"
          :disabled="disabled"
          class="flex size-7 shrink-0 items-center justify-center rounded-chrome text-fg-3 transition-colors hover:bg-line hover:text-fg"
          :aria-label="`Pin to ${at}`"
          @click="setScope('moment')"
        >
          <UIcon name="i-lucide-clock" class="size-3.5" />
        </button>
      </UTooltip>
      <UDropdownMenu v-if="!disabled" :items="modeItems" :content="{ align: 'end', side: 'top', sideOffset: 6 }" :ui="menuUi">
        <button
          type="button"
          :disabled="disabled"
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
          :disabled="disabled"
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
          :disabled="disabled || busy || !hasText"
          :aria-label="sendLabel"
          class="ml-0.5 flex size-7 shrink-0 items-center justify-center rounded-full transition-colors"
          :class="hasText && !disabled ? 'bg-primary text-white' : 'bg-line text-fg-4'"
        >
          <UIcon :name="sendIcon" class="size-4" :class="busy ? 'animate-spin' : ''" />
        </button>
      </UTooltip>
    </div>
  </form>
</template>
