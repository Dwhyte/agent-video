<script setup lang="ts">
import { useDisplay } from 'vuetify'

import AppTooltip from '~/components/ui/AppTooltip.vue'
import { appNavItems, appSideNavItems, isAppNavPathActive } from '~/constants/appNav'

const emit = defineEmits<{
  openNav: []
  openCreate: []
}>()

const display = useDisplay()
const route = useRoute()

const isDesktop = computed(() => display.mdAndUp.value)

type BottomNavAction =
  | { id: string; label: string; icon: string; kind: 'menu' | 'create' }
  | { id: string; label: string; icon: string; kind: 'link' | 'home'; to: string }

const actions = computed<BottomNavAction[]>(() => {
  const firstAction: BottomNavAction = isDesktop.value
    ? {
        id: 'library',
        label: 'Library',
        icon: 'hugeicons:folder-library',
        kind: 'home',
        to: '/',
      }
    : { id: 'menu', label: 'Menu', icon: 'lucide:menu', kind: 'menu' }

  return [
    firstAction,
    ...appNavItems
      .filter((item) => item.to)
      .map((item) => ({
        id: item.key,
        label: item.label,
        icon: item.icon,
        kind: 'link' as const,
        to: item.to!,
      })),
    { id: 'new', label: 'Upload', icon: 'lucide:plus', kind: 'create' },
  ]
})

function isLinkAction(
  action: BottomNavAction,
): action is Extract<BottomNavAction, { kind: 'link' | 'home' }> {
  return action.kind === 'link' || action.kind === 'home'
}

function isActionActive(action: Extract<BottomNavAction, { to: string }>): boolean {
  const sideItem = appSideNavItems.find((item) => item.key === action.id)

  if (sideItem) {
    return isAppNavPathActive(route.path, sideItem.to, sideItem.match)
  }

  return isAppNavPathActive(route.path, action.to)
}

function actionClasses(): string {
  return 'bottom-nav-action shrink-0 text-white'
}

function onAction(action: BottomNavAction): void {
  if (action.kind === 'menu') {
    emit('openNav')
    return
  }

  if (action.kind === 'create') {
    emit('openCreate')
  }
}
</script>

<template>
  <nav
    class="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4"
    style="bottom: max(22px, env(safe-area-inset-bottom, 0px))"
    aria-label="Quick actions"
  >
    <div
      data-floating-container-inner
      class="bottom-nav-pill pointer-events-auto relative rounded-[14px] bg-shell-ink px-1.5 py-1.5 shadow-[0_12px_30px_rgba(10,10,11,0.45)]"
    >
      <div class="bottom-nav-layer flex items-center gap-1.5 opacity-100">
        <template v-for="action in actions" :key="action.id">
          <AppTooltip :text="action.label" :disabled="!isDesktop">
            <template #activator="tooltipProps">
              <v-btn
                v-if="isLinkAction(action)"
                v-bind="tooltipProps"
                :to="action.to"
                :icon="action.icon"
                variant="text"
                rounded="lg"
                density="comfortable"
                :class="actionClasses()"
                :aria-label="action.label"
                :active="isActionActive(action)"
              />

              <v-btn
                v-else
                v-bind="tooltipProps"
                :icon="action.icon"
                variant="text"
                rounded="lg"
                density="comfortable"
                :class="actionClasses()"
                :aria-label="action.label"
                @click="onAction(action)"
              />
            </template>
          </AppTooltip>
        </template>
      </div>
    </div>
  </nav>
</template>

<style scoped>
.bottom-nav-action.v-btn {
  width: 40px;
  height: 40px;
}

.bottom-nav-action :deep(.v-icon) {
  font-size: 20px;
}

@media (prefers-reduced-motion: reduce) {
  .bottom-nav-pill,
  .bottom-nav-layer {
    transition: none;
  }
}
</style>
