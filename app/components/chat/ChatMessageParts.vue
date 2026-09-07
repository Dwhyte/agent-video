<script setup lang="ts">
import type { ChatMessagePart } from '~/stores/reelAsk'

defineProps<{
  parts: ChatMessagePart[]
}>()
</script>

<template>
  <div class="flex flex-col gap-2">
    <div
      v-for="(part, index) in parts"
      :key="`${part.type}-${index}`"
    >
      <slot
        v-if="part.type === 'starter_chips'"
        name="starter-chips"
        :chips="part.chips"
      />
      <div
        v-else-if="part.type === 'briefing'"
        class="border-border bg-muted/40 rounded-xl border px-3 py-2.5 text-sm"
      >
        <div class="flex items-center justify-between gap-3 py-0.5">
          <span class="text-muted-foreground">Clips</span>
          <span class="text-foreground font-medium tabular-nums">{{ part.clips }}</span>
        </div>
        <div class="flex items-center justify-between gap-3 py-0.5">
          <span class="text-muted-foreground">Signature book</span>
          <span class="text-foreground font-medium">{{ part.signatureBook }}</span>
        </div>
        <div class="flex items-center justify-between gap-3 py-0.5">
          <span class="text-muted-foreground">Max length</span>
          <span class="text-foreground font-medium tabular-nums">{{ part.maxLength }}</span>
        </div>
      </div>
      <div
        v-else-if="part.type === 'caption_preview'"
        class="border-border bg-muted/40 rounded-xl border px-3 py-2 text-sm"
      >
        <p class="text-muted-foreground m-0 text-xs font-medium uppercase tracking-wide">
          Caption preview
        </p>
        <p class="text-foreground m-0 mt-1 font-semibold">{{ part.text }}</p>
        <p class="text-muted-foreground m-0 mt-0.5 text-xs tabular-nums">
          @ {{ part.start.toFixed(1) }}s
        </p>
      </div>
      <div
        v-else-if="part.type === 'version'"
        class="flex items-center gap-2"
      >
        <v-chip
          variant="flat"
          size="x-small"
          label
          :ripple="false"
          color="primary"
          class="font-medium"
        >
          v{{ part.versionNumber }}
        </v-chip>
      </div>
    </div>
  </div>
</template>
