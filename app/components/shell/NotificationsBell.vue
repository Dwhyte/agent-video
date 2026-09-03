<script setup lang="ts">
import { useNotificationsStore } from '~/stores/notifications'

const notifications = useNotificationsStore()
</script>

<template>
  <v-btn
    icon
    variant="text"
    rounded="lg"
    density="comfortable"
    class="shrink-0"
    aria-label="Open notifications"
    @click="notifications.open()"
  >
    <v-badge
      v-if="notifications.unreadCount > 0"
      dot
      location="top end"
      offset-x="2"
      offset-y="2"
    >
      <v-icon icon="lucide:bell" size="20" />
    </v-badge>
    <v-icon v-else icon="lucide:bell" size="20" />
  </v-btn>
</template>
