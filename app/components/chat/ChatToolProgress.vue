<script setup lang="ts">
defineProps<{
  items: Array<{ id: string; label: string; done: boolean }>
}>()
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div
      v-for="item in items"
      :key="item.id"
      class="chat-tool-progress-item flex items-center gap-2 text-[13px]"
    >
      <v-icon
        :icon="item.done ? 'lucide:check-circle-2' : 'lucide:circle'"
        size="14"
        :class="item.done ? 'text-emerald-500' : 'text-muted-foreground'"
      />
      <span :class="item.done ? 'text-foreground' : 'text-muted-foreground'">
        {{ item.label }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.chat-tool-progress-item {
  animation: chat-tool-progress-in 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes chat-tool-progress-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
