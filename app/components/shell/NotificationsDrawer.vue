<script setup lang="ts">
import { formatReelRelativeTime } from '~/lib/reel-labels'
import {
  useNotificationsStore,
  type NotificationFeedEntry,
} from '~/stores/notifications'

const notifications = useNotificationsStore()

function itemIcon(entry: NotificationFeedEntry): string {
  switch (entry.kind) {
    case 'upload':
      return 'lucide:upload'
    case 'processing':
      return 'lucide:sparkles'
    case 'ready':
      return 'lucide:badge-check'
    case 'failed':
      return 'lucide:triangle-alert'
  }
}

function itemIconClass(entry: NotificationFeedEntry): string {
  switch (entry.kind) {
    case 'ready':
      return 'bg-primary/10 text-primary'
    case 'failed':
      return 'bg-destructive/10 text-destructive'
    case 'processing':
      return 'bg-primary/10 text-primary'
    default:
      return 'bg-muted text-muted-foreground'
  }
}

function openEntry(entry: NotificationFeedEntry): void {
  notifications.markRead(entry.reelId)
  void navigateTo(entry.href)
}

function dismissEntry(entry: NotificationFeedEntry): void {
  notifications.dismissFeedEntry(entry.id)
}
</script>

<template>
  <v-navigation-drawer
    :model-value="notifications.isOpen"
    location="end"
    temporary
    width="380"
    class="notifications-drawer surface-chrome-panel-end"
    @update:model-value="
      (open) => (open ? notifications.open() : notifications.close())
    "
  >
    <div class="flex h-full flex-col">
      <div class="border-border flex items-center justify-between border-b px-4 py-3">
        <h2 class="text-foreground m-0 text-base font-semibold tracking-tight">
          Notifications
        </h2>
        <v-btn
          icon
          variant="text"
          density="comfortable"
          rounded="lg"
          aria-label="Close notifications"
          @click="notifications.close()"
        >
          <v-icon icon="lucide:x" size="18" />
        </v-btn>
      </div>

      <div
        v-if="notifications.drawerItems.length === 0"
        class="text-muted-foreground flex flex-1 flex-col items-center justify-center px-6 text-center text-sm"
      >
        Nothing happening yet.
      </div>

      <div v-else class="flex flex-1 flex-col gap-2 overflow-y-auto p-3">
        <article
          v-for="entry in notifications.drawerItems"
          :key="entry.id"
          class="border-border bg-card flex flex-col gap-2 rounded-xl border px-3 py-3"
        >
          <div class="flex items-start gap-3">
            <div
              class="flex size-9 shrink-0 items-center justify-center rounded-lg"
              :class="itemIconClass(entry)"
            >
              <v-icon :icon="itemIcon(entry)" size="18" />
            </div>

            <div class="min-w-0 flex-1">
              <p class="text-foreground truncate text-sm font-medium">
                {{ entry.title }}
              </p>
              <p class="text-muted-foreground mt-0.5 text-sm leading-snug">
                {{ entry.body }}
              </p>
              <p class="text-muted-foreground mt-1 text-xs">
                {{
                  formatReelRelativeTime(
                    new Date(entry.updatedAt).toISOString(),
                  )
                }}
              </p>
            </div>
          </div>

          <div
            v-if="entry.progress !== null"
            class="bg-muted h-1 overflow-hidden rounded-full"
            role="progressbar"
            :aria-valuenow="entry.progress"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div
              class="bg-primary h-full rounded-full transition-[width] duration-300"
              :style="{ width: `${entry.progress}%` }"
            />
          </div>

          <div class="flex items-center gap-2">
            <v-btn
              variant="flat"
              color="primary"
              rounded="lg"
              size="small"
              @click="openEntry(entry)"
            >
              Open
            </v-btn>
            <v-btn
              variant="text"
              rounded="lg"
              size="small"
              @click="dismissEntry(entry)"
            >
              Dismiss
            </v-btn>
          </div>
        </article>
      </div>
    </div>
  </v-navigation-drawer>
</template>
