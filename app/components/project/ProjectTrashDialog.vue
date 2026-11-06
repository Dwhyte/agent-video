<script setup lang="ts">
const open = defineModel<boolean>("open", { required: true });

defineProps<{
  title: string;
  description: string;
  desktop: boolean;
  pending?: boolean;
}>();

const emit = defineEmits<{
  confirm: [];
}>();
</script>

<template>
  <UModal
    v-if="desktop"
    v-model:open="open"
    :title="title"
    :description="description"
    :ui="{
      overlay: 'bg-black/55',
      content: 'max-w-[420px] rounded-2xl bg-[#1a1a1a] shadow-[inset_0_0_0_1px_#2e2e2e] ring-0',
    }"
  >
    <template #footer>
      <UButton type="button" color="neutral" variant="solid" class="h-10 flex-1 justify-center rounded-[10px] bg-[#262626]" @click="open = false">
        Cancel
      </UButton>
      <UButton type="button" color="error" variant="solid" class="h-10 flex-1 justify-center rounded-[10px] bg-[#dc2626]" :loading="pending" @click="emit('confirm')">
        Move to trash
      </UButton>
    </template>
  </UModal>
  <UDrawer v-else v-model:open="open" :title="title" :description="description" :ui="{ content: 'bg-[#1a1a1a]' }">
    <template #body>
      <div class="flex flex-col gap-2">
        <UButton type="button" color="error" variant="solid" class="h-12 justify-center rounded-xl bg-[#dc2626]" :loading="pending" @click="emit('confirm')">
          Move to trash
        </UButton>
        <UButton type="button" color="neutral" variant="solid" class="h-12 justify-center rounded-xl bg-[#262626]" @click="open = false">
          Cancel
        </UButton>
      </div>
    </template>
  </UDrawer>
</template>
