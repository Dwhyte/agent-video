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
      content: 'settings-confirm w-[420px] max-w-[calc(100vw-2rem)] gap-[18px] bg-subtle p-5 shadow-[inset_0_0_0_1px_var(--av-line-2),0_30px_80px_rgba(0,0,0,0.6)] ring-0 divide-y-0',
      header: 'border-0 p-0 sm:p-0',
      wrapper: 'gap-1',
      title: 'text-[17px] font-semibold text-fg',
      description: 'text-[13px] leading-snug text-fg-3',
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
          class="settings-confirm-field h-9 px-2.5 text-[13px] tracking-[0.04em] text-fg"
        />
      </label>
      <p v-if="error" class="text-[13px] text-bad">{{ error }}</p>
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
  <UDrawer
    v-else
    v-model:open="open"
    :handle="false"
    :title="title"
    :description="description"
    :ui="{
      overlay: 'bg-black/55',
      content: 'settings-sheet bg-subtle! ring-0',
      container: 'gap-[18px] overflow-y-auto px-4 pt-3.5 pb-[34px]',
      header: 'min-h-0 gap-1 border-0 p-0 px-1',
      title: 'text-[17px] font-semibold text-fg',
      description: 'mt-0 text-sm leading-snug text-pretty text-fg-3',
      body: 'p-0',
    }"
  >
    <template #body>
      <div class="flex flex-col gap-[18px]">
      <input
        v-if="phrase"
        v-model="typed"
        type="text"
        autocomplete="off"
        spellcheck="false"
        autocapitalize="characters"
        placeholder="Type DELETE to confirm"
        aria-label="Type DELETE to confirm"
        class="settings-confirm-field h-11 w-full px-3 text-[15px] text-fg"
      />
      <p v-if="error" class="text-[13px] text-bad">{{ error }}</p>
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
      </div>
    </template>
  </UDrawer>
</template>

<style>
.settings-confirm {
  border-radius: 16px !important;
}

.settings-sheet {
  border-radius: 22px 22px 0 0 !important;
  background: var(--av-subtle) !important;
  box-shadow: 0 -1px 0 var(--av-line-2) !important;
}

.settings-sheet::before {
  content: "";
  display: block;
  width: 36px;
  height: 5px;
  margin: 8px auto 0;
  border-radius: 3px;
  background: var(--av-fg-6);
  flex: none;
}

input.settings-confirm-field {
  border-radius: 8px !important;
  background: transparent;
  box-shadow: inset 0 0 0 1px var(--av-line) !important;
  outline: none !important;
}

input.settings-confirm-field:focus,
input.settings-confirm-field:focus-visible {
  box-shadow: inset 0 0 0 1px #0011ff !important;
}

button.settings-confirm-btn {
  border-radius: 10px !important;
}

@media (max-width: 767px) {
  button.settings-confirm-btn {
    border-radius: 12px !important;
  }

  input.settings-confirm-field {
    border-radius: 10px !important;
  }
}

button.settings-confirm-cancel,
button.settings-confirm-cancel * {
  color: var(--av-fg) !important;
}

button.settings-confirm-cancel {
  background: var(--av-line) !important;
}

button.settings-confirm-muted,
button.settings-confirm-muted * {
  color: var(--av-fg-5) !important;
}

button.settings-confirm-muted {
  background: var(--av-line) !important;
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
  color: var(--av-page) !important;
}

button.settings-confirm-primary {
  background: var(--av-fg) !important;
}

button.settings-confirm-primary:hover {
  background: var(--av-fg-max) !important;
}
</style>
