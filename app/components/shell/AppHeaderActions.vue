<script setup lang="ts">
import { onBeforeUnmount } from "vue";

import { useAppHeaderContext } from "~/composables/useAppHeaderContext";

const { setAppHeader } = useAppHeaderContext();

setAppHeader({ hasPageActions: true });

onBeforeUnmount(() => {
  setAppHeader({ hasPageActions: false });
});
</script>

<template>
  <Teleport to="#app-header-actions" defer>
    <div class="flex shrink-0 items-center justify-end gap-1.5">
      <slot />
    </div>
  </Teleport>
</template>
