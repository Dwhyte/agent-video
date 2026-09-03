<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    size?: number;
    label?: string;
  }>(),
  {
    size: 16,
    label: "Loading",
  },
);

const uid = useId().replace(/:/g, "");
const keyframeName = `dotMatrix${uid}`;
const baseId = `dotMatrixBase${uid}`;
const litId = `dotMatrixLit${uid}`;
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 56 56"
    role="img"
    :aria-label="label"
    :width="props.size"
    :height="props.size"
    class="dot-matrix-spinner shrink-0"
    :style="{ '--dot-matrix-keyframes': keyframeName }"
  >
    <title>{{ label }}</title>
    <desc>A trailing spinner sweeps the outer ring.</desc>
    <defs>
      <circle :id="baseId" r="2.4" fill="currentColor" opacity="0.07" />
      <circle :id="litId" r="3.1" fill="currentColor" />
    </defs>
    <use :href="`#${baseId}`" x="6" y="6" />
    <use :href="`#${baseId}`" x="17" y="6" />
    <use :href="`#${baseId}`" x="28" y="6" />
    <use :href="`#${baseId}`" x="39" y="6" />
    <use :href="`#${baseId}`" x="50" y="6" />
    <use :href="`#${baseId}`" x="6" y="17" />
    <use :href="`#${baseId}`" x="17" y="17" />
    <use :href="`#${baseId}`" x="28" y="17" />
    <use :href="`#${baseId}`" x="39" y="17" />
    <use :href="`#${baseId}`" x="50" y="17" />
    <use :href="`#${baseId}`" x="6" y="28" />
    <use :href="`#${baseId}`" x="17" y="28" />
    <use :href="`#${baseId}`" x="28" y="28" />
    <use :href="`#${baseId}`" x="39" y="28" />
    <use :href="`#${baseId}`" x="50" y="28" />
    <use :href="`#${baseId}`" x="6" y="39" />
    <use :href="`#${baseId}`" x="17" y="39" />
    <use :href="`#${baseId}`" x="28" y="39" />
    <use :href="`#${baseId}`" x="39" y="39" />
    <use :href="`#${baseId}`" x="50" y="39" />
    <use :href="`#${baseId}`" x="6" y="50" />
    <use :href="`#${baseId}`" x="17" y="50" />
    <use :href="`#${baseId}`" x="28" y="50" />
    <use :href="`#${baseId}`" x="39" y="50" />
    <use :href="`#${baseId}`" x="50" y="50" />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="6"
      y="6"
      style="animation-delay: 0ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="17"
      y="6"
      style="animation-delay: 125ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="28"
      y="6"
      style="animation-delay: 250ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="39"
      y="6"
      style="animation-delay: 375ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="50"
      y="6"
      style="animation-delay: 500ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="6"
      y="17"
      style="animation-delay: 1875ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="50"
      y="17"
      style="animation-delay: 625ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="6"
      y="28"
      style="animation-delay: 1750ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="50"
      y="28"
      style="animation-delay: 750ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="6"
      y="39"
      style="animation-delay: 1625ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="50"
      y="39"
      style="animation-delay: 875ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="6"
      y="50"
      style="animation-delay: 1500ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="17"
      y="50"
      style="animation-delay: 1375ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="28"
      y="50"
      style="animation-delay: 1250ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="39"
      y="50"
      style="animation-delay: 1125ms"
    />
    <use
      class="dot-matrix-spinner__lit"
      :href="`#${litId}`"
      x="50"
      y="50"
      style="animation-delay: 1000ms"
    />
  </svg>
</template>

<style scoped>
.dot-matrix-spinner__lit {
  opacity: 0;
  animation: dotMatrixSweep 2000ms linear infinite both;
}

@keyframes dotMatrixSweep {
  0% {
    opacity: 0;
  }
  4% {
    opacity: 1;
  }
  26% {
    opacity: 0.08;
  }
  100% {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dot-matrix-spinner__lit {
    animation: none;
    opacity: 0.45;
  }
}
</style>
