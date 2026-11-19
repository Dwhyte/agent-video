<script setup lang="ts">
const props = defineProps<{
  title: string;
  /** Omit for a plain "← Title" bar. */
  icon?: string;
  fallback: string;
  /** Phone pages sit under the status bar. The desktop app bar does not. */
  safe?: boolean;
  /** Project pages always return home. Settings follows the page you came from. */
  history?: boolean;
  /** Always land on fallback: pop history when it is the previous page, otherwise replace. */
  parent?: boolean;
}>();

const router = useRouter();
const { goBack } = useHistoryBack(() => props.fallback);

function onBack(): void {
  if (props.parent) {
    const previous = window.history.state?.back;
    if (previous === props.fallback) {
      router.back();
    } else {
      void router.replace(props.fallback);
    }
    return;
  }


  if (props.history === false) {
    void router.push(props.fallback);
    return;
  }

  goBack();
}
</script>

<template>
  <header
    class="flex shrink-0 items-center gap-2 border-b border-subtle bg-page px-3 md:h-11 md:px-5"
    :class="safe ? 'box-content h-12 pt-[env(safe-area-inset-top)] md:pt-0' : 'h-11'"
  >
    <button type="button" class="flex size-8 shrink-0 items-center justify-center text-fg" aria-label="Back" @click="onBack">
      <UIcon name="i-lucide-arrow-left" class="size-[18px]" />
    </button>
    <template v-if="icon">
      <span class="shrink-0 text-sm text-fg-4" aria-hidden="true">/</span>
      <UIcon :name="icon" class="size-4 shrink-0 text-link" />
    </template>
    <span class="min-w-0 flex-1 truncate text-[15px] font-semibold text-fg">{{ title }}</span>
    <slot />
  </header>
</template>
