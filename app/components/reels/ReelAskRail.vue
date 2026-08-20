<script setup lang="ts">
import ReelAskPinChip from '~/components/reels/ReelAskPinChip.vue'
import { useMe } from '~/features/auth/queries'
import type { AskMessage } from '~/stores/reelAsk'
import { useReelAskStore } from '~/stores/reelAsk'

type RailTab = 'comments' | 'info' | 'ask'

type ThreadItem =
  | { type: 'date'; id: string; label: string }
  | { type: 'message'; id: string; message: AskMessage }

const AVATAR_TONES = [
  'bg-violet-500',
  'bg-rose-400',
  'bg-sky-500',
  'bg-amber-500',
  'bg-emerald-500',
] as const

const props = defineProps<{
  nextVersionNumber: number
  title?: string
  statusLabel?: string
  disabled?: boolean
}>()

const emit = defineEmits<{
  send: []
}>()

const askStore = useReelAskStore()
const { data: user } = useMe()
const transcriptRef = ref<HTMLElement | null>(null)
const collapsed = ref(false)
const activeTab = ref<RailTab>('comments')

const userName = computed(() => user.value?.name?.trim() || user.value?.email || 'You')
const userAvatarUrl = computed(() => user.value?.avatarUrl ?? null)
const commentCount = computed(
  () => askStore.messages.filter((message) => message.role === 'user').length,
)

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

const showComposer = computed(() => activeTab.value !== 'info')

const threadItems = computed<ThreadItem[]>(() => {
  const items: ThreadItem[] = []
  let lastDate = ''

  for (const message of askStore.messages) {
    const label = formatDatePill(message.createdAt)

    if (label !== lastDate) {
      lastDate = label
      items.push({ type: 'date', id: `date-${message.id}`, label })
    }

    items.push({ type: 'message', id: message.id, message })
  }

  return items
})

watch(
  () => askStore.messages.length,
  async () => {
    await nextTick()
    scrollToBottom()
  },
)

watch(activeTab, async () => {
  await nextTick()
  scrollToBottom()
})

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

function formatDatePill(timestamp: number): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date(timestamp))
}

function authorName(message: AskMessage): string {
  return message.role === 'user' ? userName.value : 'Agent'
}

function authorInitial(message: AskMessage): string {
  return authorName(message).charAt(0).toUpperCase()
}

function avatarClass(message: AskMessage): string {
  if (message.role === 'agent') {
    return 'bg-teal-500'
  }

  const name = authorName(message)
  let hash = 0

  for (const character of name) {
    hash += character.charCodeAt(0)
  }

  return AVATAR_TONES[hash % AVATAR_TONES.length] ?? 'bg-violet-500'
}
</script>

<template>
  <aside
    v-if="collapsed"
    class="flex items-start"
  >
    <div class="rounded-[20px] bg-reel-panel p-1 shadow-[0_12px_40px_rgba(0,0,0,0.28)]">
      <v-btn
        icon="lucide:chevron-left"
        variant="text"
        density="comfortable"
        rounded="lg"
        class="text-white"
        aria-label="Expand comments"
        @click="collapsed = false"
      />
    </div>
  </aside>

  <aside
    v-else
    class="flex h-full min-h-[280px] w-full flex-col overflow-hidden rounded-[28px] bg-reel-panel text-white shadow-[0_12px_40px_rgba(0,0,0,0.28)] lg:min-h-0 lg:w-80"
  >
    <header class="flex shrink-0 items-center gap-1.5 px-2.5 pt-2.5 pb-2">
      <v-btn
        icon="lucide:chevron-right"
        variant="text"
        density="comfortable"
        rounded="lg"
        class="shrink-0 text-white/80"
        aria-label="Collapse comments"
        @click="collapsed = true"
      />

      <div class="flex min-w-0 flex-1 items-center gap-1">
        <v-btn
          variant="flat"
          rounded="pill"
          density="comfortable"
          class="reel-ask-tab h-8 min-w-0 px-2.5 text-[13px] font-medium"
          :class="activeTab === 'comments' ? 'reel-ask-tab--active' : undefined"
          aria-label="Comments"
          @click="activeTab = 'comments'"
        >
          Comments
          <span
            v-if="commentCount > 0"
            class="ml-1.5 inline-flex size-4 items-center justify-center rounded-full bg-white/20 text-[10px] font-semibold leading-none"
          >
            {{ commentCount }}
          </span>
        </v-btn>

        <v-btn
          icon="lucide:info"
          variant="flat"
          rounded="pill"
          density="comfortable"
          class="reel-ask-tab size-8"
          :class="activeTab === 'info' ? 'reel-ask-tab--active' : undefined"
          aria-label="Info"
          @click="activeTab = 'info'"
        />

        <v-btn
          icon="lucide:smile"
          variant="flat"
          rounded="pill"
          density="comfortable"
          class="reel-ask-tab size-8"
          :class="activeTab === 'ask' ? 'reel-ask-tab--active' : undefined"
          aria-label="Ask"
          @click="activeTab = 'ask'"
        />
      </div>
    </header>

    <div
      v-if="activeTab === 'info'"
      class="min-h-0 flex-1 overflow-y-auto px-5 py-4"
    >
      <p class="text-[15px] font-semibold">
        {{ title || 'Reel' }}
      </p>
      <p class="mt-1 text-sm text-white/50">
        {{ statusLabel || 'No status' }}
      </p>
      <p class="mt-5 text-sm text-white/70">
        Next run creates v{{ nextVersionNumber }}.
      </p>
    </div>

    <div
      v-else
      ref="transcriptRef"
      class="min-h-0 flex-1 overflow-y-auto px-4 py-2"
    >
      <div
        v-if="askStore.messages.length === 0"
        class="flex h-full flex-col items-center justify-center px-4 text-center"
      >
        <v-icon icon="lucide:message-square-dashed" size="28" class="text-white/30" />
        <p class="mt-3 text-sm text-white/55">
          Pin the cut or type a note. Sends with pins create a new version.
        </p>
      </div>

      <div v-else class="flex flex-col gap-5 pb-2">
        <template v-for="item in threadItems" :key="item.id">
          <div v-if="item.type === 'date'" class="flex justify-center">
            <span class="rounded-full bg-black/35 px-3 py-1 text-[11px] font-medium text-white/45">
              {{ item.label }}
            </span>
          </div>

          <div v-else class="flex gap-2.5">
            <v-avatar size="28" :class="avatarClass(item.message)" class="mt-0.5 shrink-0 text-white">
              <v-img
                v-if="item.message.role === 'user' && userAvatarUrl"
                :src="userAvatarUrl"
                :alt="authorName(item.message)"
              />
              <span v-else class="text-[11px] font-semibold">
                {{ authorInitial(item.message) }}
              </span>
            </v-avatar>

            <div class="min-w-0 flex-1 pt-0.5">
              <p class="text-[13px] font-semibold leading-none">
                {{ authorName(item.message) }}
              </p>

              <div
                v-if="item.message.role === 'user' && item.message.pins.length > 0"
                class="mt-2 flex flex-wrap gap-1.5"
              >
                <ReelAskPinChip
                  v-for="pin in item.message.pins"
                  :key="pin.id"
                  :pin="pin"
                  compact
                />
              </div>

              <p
                v-if="item.message.role === 'user' && item.message.text"
                class="mt-1.5 text-[13px] leading-snug text-white/95"
              >
                {{ item.message.text }}
              </p>

              <div v-if="item.message.role === 'agent'" class="mt-1.5 flex items-center gap-2">
                <v-progress-circular
                  v-if="item.message.pending"
                  indeterminate
                  color="white"
                  size="14"
                  width="2"
                />
                <p class="text-[13px] leading-snug text-white/90">
                  {{ item.message.text }}
                </p>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>

    <footer v-if="showComposer" class="shrink-0 px-3 pb-3 pt-1">
      <p v-if="runHint" class="mb-2 px-1 text-xs font-medium text-white/55">
        {{ runHint }}
      </p>

      <div v-if="askStore.pendingPins.length > 0" class="mb-2 flex flex-wrap gap-1.5 px-1">
        <ReelAskPinChip
          v-for="pin in askStore.pendingPins"
          :key="pin.id"
          :pin="pin"
          removable
          compact
          @remove="askStore.removePin(pin.id)"
        />
      </div>

      <v-textarea
          v-model="askStore.draftText"
          placeholder="Add a comment"
          aria-label="Message composer"
          rows="1"
          max-rows="4"
          auto-grow
          no-resize
          hide-details
          center-affix
          variant="solo-filled"
          flat
          rounded="pill"
          bg-color="white"
          class="reel-ask-composer"
          :disabled="disabled"
          @keydown.enter.exact.prevent="handleSend"
        >
          <template #append-inner>
            <v-btn
              icon="lucide:arrow-up"
              rounded="circle"
              size="x-small"
              class="reel-ask-send bg-neutral-400 text-white"
              :disabled="!canSend"
              aria-label="Send message"
              @click="handleSend"
            />
          </template>
        </v-textarea>
    </footer>
  </aside>
</template>
