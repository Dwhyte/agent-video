<script setup lang="ts">
const props = defineProps<{
  chips: string[]
  disabled?: boolean
}>()

const emit = defineEmits<{
  select: [chip: string]
}>()
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <v-chip
      v-for="chip in chips"
      :key="chip"
      variant="outlined"
      size="small"
      label
      class="text-foreground cursor-pointer"
      :disabled="disabled"
      @click="emit('select', chip)"
    >
      {{ chip }}
    </v-chip>
  </div>
</template>
