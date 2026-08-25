<script setup lang="ts">
import { reelBucket } from "~/lib/reel-labels";
import type { ReelSummary } from "~/types/reel";

/** Header/chip filter: null = all, working = bucket, else raw ReelStatus string. */
type StatusFilter = string | null;

const model = defineModel<StatusFilter>({ default: null });

const props = defineProps<{
  reels: ReelSummary[];
}>();

const chips: { filter: StatusFilter }[] = [
  { filter: null },
  { filter: "working" },
  { filter: "ready" },
  { filter: "approved" },
  { filter: "uploaded" },
  { filter: "failed" },
];

function chipLabel(filter: StatusFilter): string {
  if (filter === null) {
    return "All reels";
  }

  if (filter === "working") {
    return "Working";
  }

  if (filter === "ready") {
    return "Done";
  }

  if (filter === "uploaded") {
    return "Ready to run";
  }

  if (filter === "approved") {
    return "Published";
  }

  return "Failed";
}

function chipCount(filter: StatusFilter): number {
  if (filter === null) {
    return props.reels.length;
  }

  if (filter === "working") {
    return props.reels.filter((reel) => reelBucket(reel.status) === "working")
      .length;
  }

  return props.reels.filter((reel) => reel.status === filter).length;
}

function isActive(filter: StatusFilter): boolean {
  return model.value === filter;
}

function selectChip(filter: StatusFilter): void {
  model.value = filter;
}
</script>

<template>
  <div class="scrollbar-thin flex min-w-0 gap-1.5 overflow-x-auto pb-0.5">
      <v-chip
        v-for="chip in chips"
        :key="String(chip.filter)"
        :variant="isActive(chip.filter) ? 'flat' : 'tonal'"
        size="small"
        label
        :ripple="false"
        class="shrink-0 font-medium whitespace-nowrap"
        :class="
          isActive(chip.filter)
            ? 'bg-foreground! text-background!'
            : 'bg-muted/60 text-muted-foreground'
        "
        @click="selectChip(chip.filter)"
      >
        <span
          v-if="chip.filter === 'working' && chipCount('working') > 0"
          class="bg-primary mr-1.5 inline-block size-1.5 animate-pulse rounded-full"
          aria-hidden="true"
        />
        {{ chipLabel(chip.filter) }}
        <span class="ml-1 tabular-nums opacity-70">({{ chipCount(chip.filter) }})</span>
      </v-chip>
    </div>
</template>

<style scoped>
@media (prefers-reduced-motion: reduce) {
  .animate-pulse {
    animation: none;
  }
}
</style>
