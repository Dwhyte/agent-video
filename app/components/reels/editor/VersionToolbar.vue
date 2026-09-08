<script setup lang="ts">
import IconifyIcon from '~/components/IconifyIcon.vue'

defineProps<{
  playing?: boolean
  spreadOpen?: boolean
}>()

const emit = defineEmits<{
  play: []
  toggleSpread: []
}>()
</script>

<template>
  <div
    class="border-border absolute left-0 top-[-43px] z-[9] inline-flex items-center gap-px rounded-full border bg-white p-[3px] shadow-sm"
  >
    <v-btn
      icon
      variant="text"
      size="x-small"
      rounded="circle"
      class="text-primary"
      :aria-label="playing ? 'Stop' : 'Watch the cut'"
      @click="emit('play')"
    >
      <IconifyIcon :name="playing ? 'lucide:pause' : 'lucide:play'" class="size-[17px]" />
    </v-btn>

    <v-btn icon variant="text" size="x-small" rounded="circle" disabled aria-label="Tighter">
      <IconifyIcon name="lucide:fold-horizontal" class="size-[17px]" />
    </v-btn>

    <v-btn icon variant="text" size="x-small" rounded="circle" disabled aria-label="Swap a take">
      <IconifyIcon name="lucide:repeat" class="size-[17px]" />
    </v-btn>

    <v-btn icon variant="text" size="x-small" rounded="circle" disabled aria-label="Post it">
      <IconifyIcon name="lucide:send" class="size-[17px]" />
    </v-btn>

    <span class="bg-border mx-[3px] h-[18px] w-px flex-none" aria-hidden="true" />

    <v-btn
      icon
      variant="text"
      size="x-small"
      rounded="circle"
      class="text-primary"
      :class="spreadOpen ? 'bg-primary/10' : ''"
      :aria-label="
        spreadOpen ? 'Put the clips back in a stack' : 'Spread the clips out'
      "
      @click.stop="emit('toggleSpread')"
    >
      <IconifyIcon
        :name="spreadOpen ? 'lucide:layers' : 'lucide:columns-3'"
        class="size-[17px]"
      />
    </v-btn>

    <v-btn icon variant="text" size="x-small" rounded="circle" disabled aria-label="More">
      <IconifyIcon name="lucide:ellipsis" class="size-[17px]" />
    </v-btn>
  </div>
</template>
