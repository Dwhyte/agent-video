<script setup lang="ts">
import { useMe } from '~/features/auth/queries'
import { useFirstName } from '~/composables/useFirstName'

const props = withDefaults(
  defineProps<{
    messageId: string
    role: 'user' | 'agent'
    error?: boolean
    latest?: boolean
    live?: boolean
    minHeight?: string
  }>(),
  {
    error: false,
    latest: false,
    live: false,
  },
)

const { data: user } = useMe()
const firstName = useFirstName(user)

const messageRole = computed(() =>
  props.role === 'agent' ? 'assistant' : 'user',
)

const displayName = computed(() => {
  if (props.role === 'agent') {
    return 'Assistant'
  }

  if (firstName.value !== 'there') {
    return firstName.value
  }

  const emailName = user.value?.email?.split('@')[0]?.trim()

  return emailName || 'You'
})

const initials = computed(() => {
  const first = displayName.value.trim().charAt(0)

  return first !== '' ? first.toUpperCase() : 'Y'
})

const avatarFailed = ref(false)

watch(
  () => user.value?.avatarUrl,
  () => {
    avatarFailed.value = false
  },
)

const showAvatarImage = computed(
  () => Boolean(user.value?.avatarUrl) && !avatarFailed.value,
)
</script>

<template>
  <div
    class="chat-message flex w-full flex-col gap-2"
    :class="latest ? 'scroll-mt-6' : undefined"
    :style="minHeight ? { minHeight } : undefined"
    :data-message-id="messageId"
    :data-message-role="messageRole"
    :data-error="error ? 'true' : 'false'"
    :data-chat-role="role"
    :data-chat-turn="latest ? 'latest' : undefined"
  >
    <div class="flex items-center gap-2">
      <v-avatar
        size="24"
        rounded="lg"
        class="shrink-0"
        :class="
          role === 'agent'
            ? 'bg-foreground text-background'
            : 'bg-muted text-foreground'
        "
      >
        <v-icon
          v-if="role === 'agent'"
          icon="lucide:sparkles"
          size="14"
        />
        <v-img
          v-else-if="showAvatarImage"
          :src="user?.avatarUrl ?? undefined"
          :alt="displayName"
          referrerpolicy="no-referrer"
          @error="avatarFailed = true"
        />
        <span v-else class="text-[11px] font-semibold">{{ initials }}</span>
      </v-avatar>
      <span class="text-foreground text-sm font-medium">
        {{ displayName }}
      </span>
    </div>

    <div
      class="min-w-0"
      :data-chat-agent-body="live ? 'live' : undefined"
    >
      <slot />
    </div>
  </div>
</template>
