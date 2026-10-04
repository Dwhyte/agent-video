<script setup lang="ts">
import type { StudioReelsListData } from '~/features/studio/queries'

type Reel = StudioReelsListData[number]

defineProps<{
  reel: Reel
}>()

function phaseLabel(reel: Reel): string | null {
  if (!reel.phase) {
    return null
  }

  return reel.step != null ? `${reel.phase} · ${reel.step}` : reel.phase
}
</script>

<template>
  <UCard variant="outline" class="rounded-2xl">
    <div class="flex flex-col gap-3">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 class="text-base font-semibold text-[var(--ui-text)]">
            {{ reel.name ?? reel.slug }}
          </h2>
          <p
            v-if="phaseLabel(reel)"
            class="text-xs text-[var(--ui-text-muted)]"
          >
            {{ phaseLabel(reel) }}
          </p>
        </div>
        <UBadge variant="subtle" size="sm">
          {{ reel.status }}
        </UBadge>
      </div>
      <div
        v-if="!(reel.takes?.length)"
        class="text-sm text-[var(--ui-text-muted)]"
      >
        No files yet.
      </div>
      <div v-else class="flex flex-col gap-2">
        <StudioTakeRow
          v-for="take in reel.takes ?? []"
          :key="take.id"
          :take="take"
        />
      </div>
    </div>
  </UCard>
</template>
