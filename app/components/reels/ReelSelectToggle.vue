<script setup lang="ts">
import { useReelSelectionStore } from "~/stores/reelSelection";

const props = defineProps<{
  reelId: string;
  reelTitle: string;
}>();

const selection = useReelSelectionStore();

const selected = computed(() => selection.isSelected(props.reelId));

function onToggle(event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();
  selection.toggle(props.reelId, props.reelTitle);
}
</script>

<template>
  <v-btn
    type="button"
    variant="flat"
    rounded="lg"
    size="small"
    class="reel-select-toggle"
    :class="{ 'reel-select-toggle--on': selected }"
    :aria-pressed="selected"
    :aria-label="selected ? 'Deselect reel' : 'Select reel'"
    @click="onToggle"
  >
    <v-icon v-if="selected" icon="lucide:check" size="14" />
  </v-btn>
</template>

<style scoped>
.reel-select-toggle {
  width: 26px;
  height: 26px;
  min-width: 26px;
  padding: 0;
  background: transparent !important;
  color: #fff !important;
  box-shadow: inset 0 0 0 1.5px rgb(255 255 255 / 0.92);
}

.reel-select-toggle :deep(.v-btn__overlay),
.reel-select-toggle :deep(.v-btn__underlay) {
  opacity: 0;
}

.reel-select-toggle--on {
  background: var(--primary) !important;
  color: #fff !important;
  box-shadow: none;
}

.reel-select-toggle :deep(.v-icon) {
  font-size: 14px;
}
</style>
