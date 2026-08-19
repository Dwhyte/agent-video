<script setup lang="ts">
import { useDisplay } from 'vuetify'
import MobileBottomSheet from '~/components/adaptive/MobileBottomSheet.vue'
import { useSignatureBook } from '~/composables/useSignatureBook'

const { open, closeBook } = useSignatureBook()
const display = useDisplay()
const isDesktop = computed(() => display.mdAndUp.value)
</script>

<template>
  <MobileBottomSheet v-if="!isDesktop" v-model:open="open" size="full">
    <div class="signature-book-paper flex h-full min-h-0 flex-col bg-white text-[#111111]">
      <header class="flex shrink-0 items-center justify-between gap-3 border-b border-[#e5e7eb] px-5 py-4">
        <h2 class="text-lg font-semibold tracking-tight">
          SignatureBook
        </h2>
        <v-btn
          icon
          variant="text"
          rounded="lg"
          density="comfortable"
          aria-label="Close SignatureBook"
          @click="closeBook"
        >
          <v-icon icon="lucide:x" size="20" />
        </v-btn>
      </header>
      <div class="min-h-0 flex-1 overflow-y-auto px-6 py-8">
        <p class="text-sm text-[#6b7280]">
          Your house taste — type, pacing, cut habits. Runs pull from here unless a project book overrides.
        </p>
      </div>
    </div>
  </MobileBottomSheet>

  <v-dialog
    v-else
    v-model="open"
    max-width="720"
    scrollable
    content-class="signature-book-dialog"
  >
    <div class="signature-book-paper overflow-hidden rounded-2xl bg-white text-[#111111] shadow-[0_24px_80px_rgb(0_0_0/0.35)]">
      <header class="flex items-center justify-between gap-3 border-b border-[#e5e7eb] px-6 py-4">
        <h2 class="text-lg font-semibold tracking-tight">
          SignatureBook
        </h2>
        <v-btn
          icon
          variant="text"
          rounded="lg"
          density="comfortable"
          aria-label="Close SignatureBook"
          @click="closeBook"
        >
          <v-icon icon="lucide:x" size="20" />
        </v-btn>
      </header>
      <div class="px-8 py-10">
        <p class="text-sm leading-relaxed text-[#6b7280]">
          Your house taste — type, pacing, cut habits. Runs pull from here unless a project book overrides.
        </p>
      </div>
    </div>
  </v-dialog>
</template>
