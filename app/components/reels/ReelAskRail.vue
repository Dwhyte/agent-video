<script setup lang="ts">
import ReelAskPinChip from '~/components/reels/ReelAskPinChip.vue'
import { useReelAskStore } from '~/stores/reelAsk'

const props = defineProps<{
  nextVersionNumber: number
  disabled?: boolean
}>()

const emit = defineEmits<{
  send: []
}>()

const askStore = useReelAskStore()
const transcriptRef = ref<HTMLElement | null>(null)

const runHint = computed(() => {
  const count = askStore.pendingPins.length

  if (count === 0) {
    return null
  }

  return `${count} pin${count === 1 ? '' : 's'} · creates v${props.nextVersionNumber}`
})

const canSend = computed(() => {
  if (props.disabled) {
    return false
  }

  return askStore.draftText.trim() !== '' || askStore.pendingPins.length > 0
})

watch(
  () => askStore.messages.length,
  async () => {
    await nextTick()
    scrollToBottom()
  },
)

onMounted(() => {
  scrollToBottom()
})

function scrollToBottom(): void {
  if (!transcriptRef.value) {
    return
  }

  transcriptRef.value.scrollTop = transcriptRef.value.scrollHeight
}

function handleSend(): void {
  if (!canSend.value) {
    return
  }

  emit('send')
}
</script>

<template>
  <aside class="flex h-full min-h-0 flex-col bg-shell-ink text-white">
    <header class="shrink-0 border-b border-white/10 px-4 py-3">
      <div class="flex items-center gap-2">
        <v-chip size="small" variant="flat" color="white" class="bg-white/10 text-white" :ripple="false">
          Ask
        </v-chip>
      </div>
    </header>

    <div ref="transcriptRef" class="min-h-0 flex-1 overflow-y-auto px-4 py-4">
      <div v-if="askStore.messages.length === 0" class="flex h-full flex-col items-center justify-center text-center">
        <v-icon icon="lucide:message-square-dashed" size="28" class="text-white/30" />
        <p class="mt-3 text-sm text-white/60">
          Pin the cut or type a note. Sends with pins create a new version.
        </p>
      </div>

      <div v-else class="flex flex-col gap-4">
        <div
          v-for="message in askStore.messages"
          :key="message.id"
          class="flex flex-col gap-2"
          :class="message.role === 'user' ? 'items-end' : 'items-start'"
        >
          <div
            class="max-w-[92%] rounded-2xl px-3 py-2.5"
            :class="message.role === 'user' ? 'bg-white/10' : 'bg-black/30'"
          >
            <div v-if="message.role === 'user' && message.pins.length > 0" class="mb-2 flex flex-wrap gap-1.5">
              <ReelAskPinChip
                v-for="pin in message.pins"
                :key="pin.id"
                :pin="pin"
                compact
              />
            </div>

            <p v-if="message.role === 'user' && message.text" class="text-sm text-white">
              {{ message.text }}
            </p>

            <div v-if="message.role === 'agent'" class="flex items-center gap-2">
              <v-progress-circular
                v-if="message.pending"
                indeterminate
                color="white"
                size="16"
                width="2"
              />
              <p class="text-sm text-white/90">{{ message.text }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <footer class="shrink-0 border-t border-white/10 p-4">
      <p v-if="runHint" class="mb-2 text-xs font-medium text-white/60">
        {{ runHint }}
      </p>

      <div v-if="askStore.pendingPins.length > 0" class="mb-2 flex flex-wrap gap-1.5">
        <ReelAskPinChip
          v-for="pin in askStore.pendingPins"
          :key="pin.id"
          :pin="pin"
          removable
          compact
          @remove="askStore.removePin(pin.id)"
        />
      </div>

      <div class="flex items-end gap-2">
        <v-textarea
          v-model="askStore.draftText"
          placeholder="Type a note…"
          aria-label="Message composer"
          rows="1"
          auto-grow
          hide-details
          variant="solo-filled"
          flat
          rounded="xl"
          bg-color="white"
          class="reel-ask-composer grow"
          @keydown.enter.exact.prevent="handleSend"
        />

        <v-btn
          icon="lucide:arrow-up"
          color="primary"
          rounded="circle"
          size="small"
          :disabled="!canSend"
          aria-label="Send message"
          @click="handleSend"
        />
      </div>
    </footer>
  </aside>
</template>

<style scoped>
.reel-ask-composer :deep(.v-field) {
  border-radius: 9999px;
}
</style>
