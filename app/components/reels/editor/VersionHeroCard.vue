<script setup lang="ts">
import { VERSION_CARD_HEIGHT, VERSION_CARD_WIDTH } from '~/lib/reels/versionRow'

defineProps<{
  versionTag: string
  durationLabel: string | null
  cutting?: boolean
}>()
</script>

<template>
  <div class="relative flex-none" :style="{ width: `${VERSION_CARD_WIDTH}px` }">
    <div
      class="version-hero-face relative overflow-hidden rounded-xl shadow-md"
      :style="{ width: `${VERSION_CARD_WIDTH}px`, height: `${VERSION_CARD_HEIGHT}px` }"
    >
      <div v-if="cutting" class="version-hero-gradient absolute inset-0">
        <div class="version-cap absolute inset-x-3 top-0 h-[2.5px]" />
      </div>

      <template v-else>
        <div class="version-hero-gradient absolute inset-0" />
        <div
          class="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-[#cfcbf6]"
        />
        <div
          class="pointer-events-none absolute inset-x-0 bottom-0 h-14 rounded-b-xl bg-linear-to-t from-[rgb(12_12_16/0.55)] to-transparent"
        />
        <div class="relative z-[1] size-full overflow-hidden rounded-xl">
          <slot />
        </div>
      </template>

      <div
        v-if="durationLabel"
        class="pointer-events-none absolute bottom-2 left-[9px] z-[2] font-mono text-[11.5px] font-medium text-white"
        style="text-shadow: 0 1px 3px rgb(0 0 0 / 0.5)"
      >
        {{ durationLabel }}
      </div>
      <div
        class="pointer-events-none absolute bottom-2 right-[9px] z-[2] font-mono text-[11.5px] font-medium text-white/80"
        style="text-shadow: 0 1px 3px rgb(0 0 0 / 0.5)"
      >
        {{ versionTag }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.version-hero-face {
  box-shadow: 0 8px 22px rgb(26 26 34 / 0.12);
}

.version-hero-gradient {
  background: linear-gradient(
    180deg,
    color-mix(in oklab, var(--muted) 92%, var(--foreground)),
    color-mix(in oklab, var(--muted) 78%, var(--foreground))
  );
}

.version-cap {
  background: linear-gradient(90deg, transparent, var(--primary), transparent);
  background-size: 220% 100%;
  animation: version-cap-shim 1.4s linear infinite;
  border-radius: 0 0 2px 2px;
}

@keyframes version-cap-shim {
  0% {
    background-position: 140% 0;
  }

  100% {
    background-position: -40% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .version-cap {
    animation: none;
  }
}
</style>
