<script setup lang="ts">
const open = defineModel<boolean>("open", { required: true });

const props = defineProps<{
  title: string;
  description: string;
  confirmLabel: string;
  desktop: boolean;
  pending?: boolean;
  phrase?: string;
  error?: string;
}>();

const emit = defineEmits<{
  confirm: [];
}>();

const typed = ref("");

const armed = computed(() => !props.phrase || typed.value === props.phrase);

watch(open, (value) => {
  if (!value) {
    typed.value = "";
  }
});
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
      content: 'settings-confirm w-[420px] max-w-[calc(100vw-2rem)] gap-[18px] bg-[#1a1a1a] p-5 shadow-[inset_0_0_0_1px_#2e2e2e,0_30px_80px_rgba(0,0,0,0.6)] ring-0 divide-y-0',
      header: 'border-0 p-0 sm:p-0',
      wrapper: 'gap-1',
      title: 'text-[17px] font-semibold text-[#fafafa]',
      description: 'text-[13px] leading-snug text-[#a3a3a3]',
      body: 'p-0 sm:p-0',
      footer: 'gap-2 p-0 sm:p-0',
    }"
  >
    <template v-if="phrase || error" #body>
      <label v-if="phrase" class="flex flex-col gap-2">
        <span class="sr-only">{{ phrase }}</span>
        <input
          v-model="typed"
          type="text"
          autocomplete="off"
          spellcheck="false"
          autocapitalize="characters"
          placeholder="Type DELETE to confirm"
          class="settings-confirm-field h-9 px-2.5 text-[13px] tracking-[0.04em] text-[#fafafa]"
        />
      </label>
      <p v-if="error" class="text-[13px] text-[#f87171]">{{ error }}</p>
    </template>
    <template #footer>
      <UButton type="button" color="neutral" variant="solid" class="settings-confirm-btn settings-confirm-cancel h-10 flex-1 justify-center text-sm font-semibold" @click="open = false">
        Cancel
      </UButton>
      <UButton
        type="button"
        color="neutral"
        variant="solid"
        class="settings-confirm-btn h-10 flex-1 justify-center text-sm font-semibold"
        :class="armed ? 'settings-confirm-danger' : 'settings-confirm-muted'"
        :disabled="!armed || pending"
        :loading="pending"
        @click="emit('confirm')"
      >
        {{ confirmLabel }}
      </UButton>
    </template>
  </UModal>
  <UDrawer v-else v-model:open="open" :title="title" :description="description" :ui="{ content: 'bg-[#1a1a1a]' }">
    <template #body>
      <input
        v-if="phrase"
        v-model="typed"
        type="text"
        autocomplete="off"
        spellcheck="false"
        autocapitalize="characters"
        placeholder="Type DELETE to confirm"
        aria-label="Type DELETE to confirm"
        class="settings-confirm-field mb-3 h-12 w-full px-3.5 text-base text-[#fafafa]"
      />
      <p v-if="error" class="mb-3 text-[13px] text-[#f87171]">{{ error }}</p>
      <div class="flex flex-col gap-2">
        <UButton
          type="button"
          color="neutral"
          variant="solid"
          class="settings-confirm-btn h-12 justify-center text-[15px] font-semibold"
          :class="armed ? 'settings-confirm-danger' : 'settings-confirm-muted'"
          :disabled="!armed || pending"
          :loading="pending"
          @click="emit('confirm')"
        >
          {{ confirmLabel }}
        </UButton>
        <UButton type="button" color="neutral" variant="solid" class="settings-confirm-btn settings-confirm-cancel h-12 justify-center text-[15px] font-semibold" @click="open = false">
          Cancel
        </UButton>
      </div>
    </template>
  </UDrawer>
</template>

<style>
.settings-confirm {
  border-radius: 16px !important;
}

input.settings-confirm-field {
  border-radius: 8px !important;
  background: transparent;
  box-shadow: inset 0 0 0 1px #262626 !important;
  outline: none !important;
}

input.settings-confirm-field:focus,
input.settings-confirm-field:focus-visible {
  box-shadow: inset 0 0 0 1px #0011ff !important;
}

button.settings-confirm-btn {
  border-radius: 10px !important;
}

button.settings-confirm-cancel,
button.settings-confirm-cancel * {
  color: #fafafa !important;
}

button.settings-confirm-cancel {
  background: #262626 !important;
}

button.settings-confirm-muted,
button.settings-confirm-muted * {
  color: #525252 !important;
}

button.settings-confirm-muted {
  background: #262626 !important;
}

button.settings-confirm-danger,
button.settings-confirm-danger * {
  color: #ffffff !important;
}

button.settings-confirm-danger {
  background: #dc2626 !important;
}

button.settings-confirm-primary,
button.settings-confirm-primary * {
  color: #0a0a0a !important;
}

button.settings-confirm-primary {
  background: #fafafa !important;
}

button.settings-confirm-primary:hover {
  background: #ffffff !important;
}
</style>
