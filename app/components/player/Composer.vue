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
const scope = ref<ComposerScope>("moment");
const pickerOpen = ref(false);
const at = computed(() => formatTimestamp(props.time));
const hasText = computed(() => draft.value.trim().length > 0);
const batch = computed(() => props.sendMode === "batch");
const showNow = computed(() => props.canSend !== false && scope.value === "reel" && batch.value && hasText.value);
const placeholder = computed(() => {
  if (scope.value === "reel") {
    return props.compact ? "Change for the whole reel…" : "What should change overall?";
  }

  return props.compact ? `Note at ${at.value}…` : `What should change at ${at.value}?`;
});
const scopes = computed(() => [
  { id: "moment" as const, label: `At ${at.value}`, icon: "i-lucide-map-pin" },
  { id: "reel" as const, label: "Whole reel", icon: "i-lucide-film" },
]);

function submit(now = false): void {
  const text = draft.value.trim();

  if (!text || props.busy) {
    return;
  }

  emit("submit", { text, scope: scope.value, now });
}

function pick(next: ComposerScope): void {
  scope.value = next;
  pickerOpen.value = false;
}

function setScope(next: ComposerScope): void {
  scope.value = next;
}

defineExpose({ setScope });
</script>

<template>
  <!-- Phone: scope chip, field, send. -->
  <div v-if="compact" class="flex flex-col">
    <div v-if="pickerOpen" class="px-3 pt-0.5 pb-2">
      <div class="inline-flex gap-0.5 rounded-[9px] bg-[#1a1a1a] p-0.5">
        <button
          v-for="option in scopes"
          :key="option.id"
          type="button"
          class="flex h-7 items-center gap-[5px] rounded-[7px] px-2.5 text-xs font-semibold"
          :class="scope === option.id ? 'bg-[#fafafa] text-[#0a0a0a]' : 'text-[#a3a3a3]'"
          @click="pick(option.id)"
        >
          <UIcon :name="option.icon" class="size-3" />{{ option.label }}
        </button>
      </div>
    </div>
    <div class="px-3 pb-[max(24px,env(safe-area-inset-bottom))]">
      <form
        class="flex items-center gap-2 rounded-control bg-[#1a1a1a] py-2 pr-2 pl-2.5"
        @submit.prevent="submit()"
      >
        <button
          type="button"
          aria-label="Choose where this note goes"
          :aria-expanded="pickerOpen"
          class="flex h-7 shrink-0 items-center gap-[5px] rounded-chrome px-[9px] text-xs font-semibold"
          :class="pickerOpen ? 'bg-[#333333]' : 'bg-[#262626]'"
          @click="pickerOpen = !pickerOpen"
        >
          <UIcon :name="scope === 'reel' ? 'i-lucide-film' : 'i-lucide-map-pin'" class="size-3" />
          {{ scope === "reel" ? "Reel" : at }}
          <UIcon name="i-lucide-chevrons-up-down" class="size-[11px] text-[#737373]" />
        </button>
        <input
          v-model="draft"
          :placeholder="placeholder"
          enterkeyhint="send"
          class="min-w-0 flex-1 bg-transparent p-0 text-base text-[#fafafa] outline-none placeholder:text-[#737373]"
          @focus="pickerOpen = false; emit('focus')"
        />
        <button
          v-if="showNow"
          type="button"
          aria-label="Send now, skip the batch"
          class="relative flex size-8 shrink-0 items-center justify-center rounded-full text-[#d4d4d4] shadow-[inset_0_0_0_1px_#333333] before:absolute before:-inset-1.5 before:content-['']"
          @click="submit(true)"
        >
          <UIcon name="i-lucide-zap" class="size-3.5" />
        </button>
        <button
          type="submit"
          :aria-label="batch ? 'Add note' : `Send to ${agentName}`"
          class="relative flex size-8 shrink-0 items-center justify-center rounded-full transition-colors before:absolute before:-inset-1.5 before:content-['']"
          :class="hasText ? 'bg-primary text-white' : 'bg-[#262626] text-[#737373]'"
        >
          <UIcon :name="busy ? 'i-lucide-loader-circle' : 'i-lucide-arrow-up'" class="size-4" :class="busy ? 'animate-spin' : ''" />
        </button>
      </form>
    </div>
  </div>

  <!-- Desktop: field on top, scope + batch switch + send underneath. -->
  <form
    v-else
    class="flex flex-col gap-2.5 rounded-[18px] bg-[#1a1a1a] pt-3 pr-3 pb-2.5 pl-4 transition-[background-color,box-shadow] duration-200 focus-within:bg-[#1c1c1c] focus-within:shadow-[inset_0_0_0_1px_#2a2a2a]"
    @submit.prevent="submit()"
  >
    <input
      v-model="draft"
      :placeholder="placeholder"
      class="bg-transparent py-1 text-[13px] text-[#fafafa] outline-none placeholder:text-[#737373]"
      @focus="emit('focus')"
    />
    <div class="flex items-center gap-2">
      <div class="flex gap-0.5 rounded-[10px] bg-[#111111] p-[3px]">
        <button
          v-for="option in scopes"
          :key="option.id"
          type="button"
          class="flex h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-[11px] font-semibold"
          :class="scope === option.id ? 'bg-[#fafafa] text-[#0a0a0a]' : 'text-[#a3a3a3]'"
          @click="scope = option.id"
        >
          <UIcon :name="option.icon" class="size-3" />{{ option.label }}
        </button>
      </div>
      <button
        type="button"
        role="switch"
        :aria-checked="batch"
        class="flex h-[26px] items-center gap-[7px] rounded-[7px] pr-2 pl-1 text-[11px] text-[#a3a3a3]"
        @click="emit('update:sendMode', batch ? 'immediate' : 'batch')"
      >
        <span class="relative h-4 w-[26px] shrink-0 rounded-full transition-colors" :class="batch ? 'bg-[#fafafa]' : 'bg-[#404040]'">
          <span class="absolute top-0.5 size-3 rounded-full bg-[#0a0a0a] transition-[left]" :class="batch ? 'left-3' : 'left-0.5'" />
        </span>
        {{ batch ? "Batch notes, send together" : "Send each note right away" }}
      </button>
      <div class="flex-1" />
      <button
        v-if="showNow"
        type="button"
        class="flex h-[26px] items-center gap-[5px] rounded-full px-2.5 text-xs font-medium whitespace-nowrap text-[#d4d4d4] shadow-[inset_0_0_0_1px_#333333] hover:text-[#fafafa] hover:shadow-[inset_0_0_0_1px_#525252]"
        @click="submit(true)"
      >
        <UIcon name="i-lucide-zap" class="size-3" />Send now
      </button>
      <button
        type="submit"
        :aria-label="batch ? 'Add to next batch' : `Send to ${agentName}`"
        class="flex size-7 items-center justify-center rounded-full transition-colors"
        :class="hasText ? 'bg-primary text-white' : 'bg-[#262626] text-[#737373]'"
      >
        <UIcon :name="busy ? 'i-lucide-loader-circle' : 'i-lucide-arrow-up'" class="size-[17px]" :class="busy ? 'animate-spin' : ''" />
      </button>
    </div>
  </form>
</template>
