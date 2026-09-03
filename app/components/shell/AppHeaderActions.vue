<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue'
import { useDisplay } from 'vuetify'

import { useAppHeaderContext } from '~/composables/useAppHeaderContext'

const display = useDisplay()
const route = useRoute()
const { setAppHeader } = useAppHeaderContext()

const canTeleport = computed(
  () =>
    route.meta.hideAppHeader !== true
    && (display.mdAndUp.value || route.meta.hideBottomNav === true),
)

setAppHeader({ hasPageActions: true })

onBeforeUnmount(() => {
  setAppHeader({ hasPageActions: false })
})
</script>

<template>
  <Teleport to="#app-header-actions" :disabled="!canTeleport" defer>
    <div class="flex shrink-0 items-center justify-end gap-1.5">
      <slot />
    </div>
  </Teleport>
</template>
