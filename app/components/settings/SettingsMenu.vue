<script setup lang="ts">
type SettingsSection = "account" | "preferences" | "connections";

defineProps<{
  connectionCount: number;
  loggingOut: boolean;
}>();

const emit = defineEmits<{
  open: [section: SettingsSection];
  logout: [];
}>();

const groups: { label: string; rows: { id: SettingsSection; label: string; icon: string }[] }[] = [
  {
    label: "Personal",
    rows: [
      { id: "account", label: "Account", icon: "i-lucide-user-round" },
      { id: "preferences", label: "Preferences", icon: "i-lucide-paintbrush" },
    ],
  },
  {
    label: "Agents",
    rows: [{ id: "connections", label: "Connections", icon: "i-lucide-plug" }],
  },
];
</script>

<template>
  <div class="min-h-0 flex-1 overflow-y-auto px-4 pt-6 pb-[calc(env(safe-area-inset-bottom,0px)+24px)]">
    <div class="flex flex-col gap-6">
      <section v-for="group in groups" :key="group.label" class="flex flex-col">
        <h2 class="pb-1 text-xs font-medium text-fg-4">{{ group.label }}</h2>
        <button
          v-for="row in group.rows"
          :key="row.id"
          type="button"
          class="flex h-13 items-center gap-3.5 border-b border-subtle text-start last:border-b-0 active:bg-hairline"
          @click="emit('open', row.id)"
        >
          <UIcon :name="row.icon" class="size-5 shrink-0 text-fg-3" />
          <span class="min-w-0 flex-1 truncate text-[15px] font-medium text-fg">{{ row.label }}</span>
          <span v-if="row.id === 'connections' && connectionCount > 0" class="text-[13px] text-fg-4">{{ connectionCount }}</span>
          <UIcon name="i-lucide-chevron-right" class="size-4 shrink-0 text-fg-5" />
        </button>
      </section>

      <section class="flex flex-col border-t border-subtle pt-2">
        <button
          type="button"
          class="flex h-13 items-center gap-3.5 text-start text-bad active:bg-hairline disabled:opacity-60"
          :disabled="loggingOut"
          @click="emit('logout')"
        >
          <UIcon
            :name="loggingOut ? 'i-lucide-loader-circle' : 'i-lucide-log-out'"
            class="size-5 shrink-0"
            :class="loggingOut ? 'animate-spin' : undefined"
          />
          <span class="min-w-0 flex-1 text-[15px] font-medium">Log out</span>
        </button>
      </section>
    </div>
  </div>
</template>
