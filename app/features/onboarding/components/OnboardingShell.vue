<script setup lang="ts">
const route = useRoute()
const mainRef = ref<HTMLElement | null>(null)

function resetScroll(): void {
  mainRef.value?.scrollTo({ top: 0 })
}

function scrollFocusedInputIntoView(event: FocusEvent): void {
  const target = event.target
  const container = mainRef.value

  if (!(target instanceof HTMLElement) || !container) {
    return
  }

  window.requestAnimationFrame(() => {
    const targetRect = target.getBoundingClientRect()
    const containerRect = container.getBoundingClientRect()
    const isFullyVisible =
      targetRect.top >= containerRect.top &&
      targetRect.bottom <= containerRect.bottom

    if (isFullyVisible) {
      return
    }

    target.scrollIntoView({ block: 'center', behavior: 'smooth' })
  })
}

watch(
  () => route.path,
  () => {
    resetScroll()
  },
)

onMounted(() => {
  resetScroll()
  mainRef.value?.addEventListener('focusin', scrollFocusedInputIntoView)
})

onBeforeUnmount(() => {
  mainRef.value?.removeEventListener('focusin', scrollFocusedInputIntoView)
})
</script>

<template>
  <div class="flex h-full flex-col bg-[var(--auth-surface)] pt-safe">
    <header v-if="$slots.header" class="shrink-0 px-5 pt-3">
      <slot name="header" />
    </header>
    <main
      ref="mainRef"
      class="onboarding-shell-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-3"
      :class="{ 'pt-3': !$slots.header }"
    >
      <slot />
    </main>
    <footer class="shrink-0 bg-[var(--auth-surface)] px-5 pt-4 pb-safe-footer">
      <slot name="footer" />
    </footer>
  </div>
</template>
