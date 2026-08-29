<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { useSignatureBook } from '~/composables/useSignatureBook'

const { open, closeBook } = useSignatureBook()
const display = useDisplay()
const { $trpc } = useNuxtApp()
const isDesktop = computed(() => display.mdAndUp.value)

const houseBook = ref<Awaited<
  ReturnType<ReturnType<typeof useNuxtApp>['$trpc']['signatureBooks']['getHouse']['query']>
> | null>(null)

const dialogWidth = computed(() => (isDesktop.value ? 1120 : 'calc(100vw - 16px)'))
const dialogHeight = computed(() =>
  isDesktop.value ? 'calc(100dvh - 40px)' : 'calc(100dvh - 16px)',
)
const viewportMargin = computed(() => (isDesktop.value ? 20 : 8))

watch(open, (isOpen) => {
  if (isOpen) {
    void loadHouseBook()
  }
})

async function loadHouseBook(): Promise<void> {
  houseBook.value = await $trpc.signatureBooks.getHouse.query()
}
</script>

<template>
  <v-dialog
    v-model="open"
    :width="dialogWidth"
    :height="dialogHeight"
    :max-width="isDesktop ? 1120 : undefined"
    :viewport-margin="viewportMargin"
    scrim="#111111"
    opacity="0.4"
    scrollable
    content-class="signature-book-dialog"
  >
    <div class="signature-book-paper flex h-full min-h-0 flex-col bg-white text-[#111111]">
      <header class="flex shrink-0 items-center justify-between gap-3 px-4 pt-3 pb-2 md:px-5 md:pt-4">
        <h2 class="min-w-0 truncate text-[13px] font-medium tracking-tight text-[#8b8b8b]">
          SignatureBook
        </h2>

        <div class="flex shrink-0 items-center gap-0.5">
          <v-btn
            icon
            variant="text"
            rounded="lg"
            density="comfortable"
            aria-label="Close SignatureBook"
            @click="closeBook"
          >
            <v-icon icon="lucide:x" size="18" />
          </v-btn>
        </div>
      </header>

      <div class="min-h-0 flex-1 overflow-y-auto px-8 pb-16 md:px-20 md:pt-6">
        <h3 class="font-display text-[2.15rem] font-semibold tracking-tight text-[#c4c4c4] md:text-[2.75rem]">
          House taste
        </h3>
        <p class="mt-5 max-w-2xl text-[17px] leading-relaxed text-[#b0b0b0] md:text-lg">
          Write cut habits, captions, and b-roll — or press / for options.
        </p>
        <p class="mt-8 max-w-xl text-sm leading-relaxed text-[#8b8b8b]">
          Runs pull from your house SignatureBook unless a reel prompt overrides.
          <span v-if="houseBook" class="block pt-2 text-xs text-[#b0b0b0]">
            {{ Array.isArray(houseBook.blocks) ? houseBook.blocks.length : 0 }} blocks saved
          </span>
        </p>
      </div>
    </div>
  </v-dialog>
</template>
