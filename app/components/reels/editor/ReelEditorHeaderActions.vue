<script setup lang="ts">
import IconifyIcon from '~/components/IconifyIcon.vue'
import { useSignatureBook } from '~/composables/useSignatureBook'

defineProps<{
  signatureLabel: string | null
}>()

const { openBook } = useSignatureBook()
</script>

<template>
  <v-btn
    v-if="signatureLabel"
    variant="outlined"
    rounded="lg"
    density="comfortable"
    class="border-border bg-background text-foreground text-none shrink-0 font-medium"
    aria-label="The rules I cut by"
    @click="openBook()"
  >
    <template #prepend>
      <IconifyIcon name="tabler:color-swatch" class="text-primary size-[17px]" />
    </template>
    {{ signatureLabel }}
    <template #append>
      <IconifyIcon name="lucide:chevron-down" class="text-muted-foreground size-[15px]" />
    </template>
  </v-btn>

  <v-btn
    color="primary"
    variant="flat"
    rounded="lg"
    density="comfortable"
    class="shadow-brand text-none shrink-0 font-semibold"
    aria-label="Add clips"
    disabled
  >
    <template #prepend>
      <IconifyIcon name="lucide:plus" class="size-4" />
    </template>
    Add clips
  </v-btn>
</template>
