<script setup lang="ts">
const { message, visible } = useSnackbar();
</script>

<template>
  <div class="pointer-events-none relative z-30 h-0">
    <Transition name="toast">
      <div
        v-if="visible"
        :key="message"
        class="absolute inset-x-0 top-3 flex justify-center"
      >
        <p
          class="flex h-9 max-w-[calc(100%-2rem)] items-center rounded-chrome bg-[#333] px-6 text-sm font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.28)] dark:bg-black"
        >
          <span class="truncate">{{ message }}</span>
        </p>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 200ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

.toast-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.toast-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@media (prefers-reduced-motion: reduce) {
  .toast-enter-active,
  .toast-leave-active {
    transition: none;
  }
}
</style>
