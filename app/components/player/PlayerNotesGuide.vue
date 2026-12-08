<script setup lang="ts">
/**
 * What to do next, in Notes, once the reel and its agent are set and before any note is written:
 * a heading, one line on how it works, then three steps.
 */
const props = defineProps<{
  /** "the original" or "V2". */
  onLabel: string;
  /** The version the agent sends back, e.g. "V1". */
  nextLabel: string;
}>();

const steps = computed(() => [
  { icon: "i-lucide-map-pin", title: "Each note sticks to a moment", sub: "Or switch to Whole reel for big changes." },
  { icon: "i-lucide-send", title: "Send them in one batch", sub: "Nothing goes out until you tap send." },
  { icon: "i-lucide-film", title: `${props.nextLabel} comes back here`, sub: "With what changed at each note." },
]);
</script>

<template>
  <section class="flex flex-col pt-1" aria-label="How notes work">
    <h2 class="text-[15px] font-semibold text-fg">Leave notes on {{ onLabel }}</h2>
    <p class="mt-1 mb-3 text-[13px] leading-normal text-pretty text-fg-3">
      Pause where something should change and type it. Your agent gets them all at once.
    </p>
    <div v-for="step in steps" :key="step.title" class="flex items-start gap-3 border-t border-hairline py-2.5">
      <UIcon :name="step.icon" class="mt-0.5 size-[15px] shrink-0 text-fg-3" />
      <span class="flex flex-col">
        <span class="text-[13px] text-fg">{{ step.title }}</span>
        <span class="text-xs text-fg-4">{{ step.sub }}</span>
      </span>
    </div>
  </section>
</template>
