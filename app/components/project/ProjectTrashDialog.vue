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
    :close="false"
    :title="title"
    :description="description"
    :ui="{
      overlay: 'bg-black/55',
      content: 'trash-dialog w-[420px] max-w-[calc(100vw-2rem)] gap-[18px] bg-[#1a1a1a] p-5 shadow-[inset_0_0_0_1px_#2e2e2e,0_30px_80px_rgba(0,0,0,0.6)] ring-0 divide-y-0',
      header: 'border-0 p-0 sm:p-0',
      wrapper: 'gap-1',
      title: 'text-[17px] font-semibold text-[#fafafa]',
      description: 'text-[13px] leading-snug text-[#a3a3a3]',
      footer: 'gap-2 p-0 sm:p-0',
    }"
  >
    <template #footer>
      <UButton type="button" color="neutral" variant="solid" class="trash-dialog-btn trash-cancel h-10 flex-1 justify-center bg-[#262626] text-sm font-semibold hover:bg-[#2e2e2e] active:bg-[#2e2e2e]" @click="open = false">
        Cancel
      </UButton>
      <UButton type="button" color="error" variant="solid" class="trash-dialog-btn trash-danger h-10 flex-1 justify-center bg-[#dc2626] text-sm font-semibold hover:bg-[#ef4444]" :loading="pending" @click="emit('confirm')">
        Move to trash
      </UButton>
    </template>
  </UModal>
  <UDrawer v-else v-model:open="open" :title="title" :description="description" :ui="{ content: 'bg-[#1a1a1a]' }">
    <template #body>
      <div class="flex flex-col gap-2">
        <UButton type="button" color="error" variant="solid" class="trash-dialog-btn trash-danger h-12 justify-center bg-[#dc2626] text-[15px] font-semibold" :loading="pending" @click="emit('confirm')">
          Move to trash
        </UButton>
        <UButton type="button" color="neutral" variant="solid" class="trash-dialog-btn trash-cancel h-12 justify-center bg-[#262626] text-[15px] font-semibold hover:bg-[#2e2e2e] active:bg-[#2e2e2e]" @click="open = false">
          Cancel
        </UButton>
      </div>
    </template>
  </UDrawer>
</template>

<style>
.trash-dialog {
  border-radius: 16px !important;
}

button.trash-dialog-btn {
  border-radius: 10px !important;
}

button.trash-cancel,
button.trash-cancel * {
  color: #fafafa !important;
}

button.trash-danger,
button.trash-danger * {
  color: #ffffff !important;
}
</style>
