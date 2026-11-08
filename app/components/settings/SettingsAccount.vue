<script setup lang="ts">
const props = defineProps<{
  name: string;
  email: string;
  avatarUrl: string | null;
  projectsThisMonth: number;
  projectCap: number;
  agentCount: number;
  saving: boolean;
  loggingOut: boolean;
}>();

const emit = defineEmits<{
  "update:name": [name: string];
  rename: [];
  logout: [];
  delete: [];
}>();

const photoFailed = ref(false);

watch(
  () => props.avatarUrl,
  () => {
    photoFailed.value = false;
  },
);

const initial = computed(() => props.name.trim().charAt(0).toUpperCase() || "E");
const showPhoto = computed(() => Boolean(props.avatarUrl) && !photoFailed.value);
const agentWord = computed(() => (props.agentCount === 1 ? "agent" : "agents"));
const bar = computed(() => {
  if (props.projectCap <= 0) {
    return 0;
  }

  return Math.min(100, Math.round((props.projectsThisMonth / props.projectCap) * 100));
});

function onNameInput(event: Event): void {
  const target = event.target;

  if (target instanceof HTMLInputElement) {
    emit("update:name", target.value);
  }
}
</script>

<template>
  <div class="min-h-0 flex-1 overflow-y-auto px-4 pt-5 pb-10 md:px-8 md:pt-7 md:pb-10">
    <div class="flex max-w-[640px] flex-col gap-7 md:gap-8">
      <section class="flex flex-col gap-3">
        <div class="flex flex-col gap-0.5 md:flex-row md:items-end md:gap-4">
          <div class="min-w-0 flex-1">
            <h2 class="font-semibold">Plan</h2>
            <p class="text-[13px] text-pretty text-[#a3a3a3] md:text-xs">
              You're on Free. {{ projectsThisMonth }} of {{ projectCap }} projects this month, {{ agentCount }} {{ agentWord }}.
            </p>
          </div>
          <button type="button" class="settings-upgrade hidden h-8 shrink-0 px-3.5 text-[13px] font-semibold md:inline-flex md:items-center">
            Upgrade
          </button>
        </div>
        <div class="relative h-1.5 overflow-hidden rounded-[3px] bg-[#1f1f1f]">
          <span class="absolute inset-y-0 left-0 rounded-[3px] bg-[#6a78ff]" :style="{ width: `${bar}%` }" />
        </div>
        <button type="button" class="settings-upgrade-block h-12 w-full text-[15px] font-semibold md:hidden">
          Upgrade
        </button>
      </section>

      <section class="flex flex-col gap-3">
        <h2 class="font-semibold">Profile</h2>
        <div class="flex items-center gap-3.5">
          <span class="flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#262626] text-[20px] font-semibold md:size-12 md:text-[18px]">
            <img
              v-if="showPhoto"
              :src="avatarUrl || undefined"
              alt=""
              referrerpolicy="no-referrer"
              class="size-full object-cover"
              @error="photoFailed = true"
            />
            <template v-else>{{ initial }}</template>
          </span>
          <button type="button" class="settings-quiet h-9 px-3.5 text-[13px] font-medium md:h-7 md:px-[11px] md:text-xs">
            Change photo
          </button>
        </div>
        <div class="flex flex-col gap-3 md:grid md:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-[13px] font-semibold text-[#a3a3a3] md:text-xs">Name</span>
            <span class="relative">
              <input
                :value="name"
                type="text"
                name="name"
                autocomplete="name"
                class="settings-field h-11 w-full px-3 text-[15px] text-[#fafafa] md:h-[34px] md:text-[13px]"
                :class="saving ? 'pe-9 md:pe-8' : 'md:px-2.5'"
                @input="onNameInput"
                @blur="emit('rename')"
                @keydown.enter.prevent="emit('rename')"
              />
              <UIcon
                v-if="saving"
                name="i-lucide-loader-circle"
                class="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 animate-spin text-[#a3a3a3]"
              />
            </span>
          </label>
          <div class="flex flex-col gap-1.5">
            <span class="text-[13px] font-semibold text-[#a3a3a3] md:text-xs">Email</span>
            <div class="flex h-11 items-center gap-2 rounded-[10px] px-3 text-[15px] text-[#737373] shadow-[inset_0_0_0_1px_#1c1c1c] md:h-[34px] md:rounded-[8px] md:px-2.5 md:text-[13px]">
              <span class="min-w-0 flex-1 truncate">{{ email }}</span>
              <UIcon name="i-lucide-lock" class="size-3.5 shrink-0 text-[#525252] md:size-3" />
            </div>
          </div>
        </div>
      </section>

      <div class="flex flex-col md:hidden">
        <button type="button" class="flex min-h-14 items-center gap-3 border-t border-[#1a1a1a] text-left" :disabled="loggingOut" @click="emit('logout')">
          <UIcon name="i-lucide-log-out" class="size-[18px] text-[#a3a3a3]" />
          <span class="min-w-0 flex-1 leading-snug">
            <span class="block font-medium">Log out</span>
            <span class="block text-xs text-[#737373]">Agents stay connected</span>
          </span>
          <UIcon name="i-lucide-chevron-right" class="size-4 text-[#525252]" />
        </button>
        <button type="button" class="flex min-h-14 items-center gap-3 border-t border-b border-[#1a1a1a] text-left" @click="emit('delete')">
          <UIcon name="i-lucide-trash-2" class="size-[18px] text-[#f87171]" />
          <span class="min-w-0 flex-1 leading-snug">
            <span class="block font-medium text-[#f87171]">Delete account</span>
            <span class="block text-xs text-[#737373]">Projects, versions and notes</span>
          </span>
          <UIcon name="i-lucide-chevron-right" class="size-4 text-[#525252]" />
        </button>
      </div>

      <section class="hidden items-center gap-3 border-t border-[#1a1a1a] pt-5 md:flex">
        <div class="min-w-0 flex-1">
          <h2 class="font-semibold">Log out</h2>
          <p class="text-xs text-pretty text-[#a3a3a3]">Your agents stay connected while you're logged out.</p>
        </div>
        <button type="button" class="settings-quiet inline-flex h-8 shrink-0 items-center gap-[7px] px-3 text-[13px] font-medium" :disabled="loggingOut" @click="emit('logout')">
          <UIcon name="i-lucide-log-out" class="size-3.5" />
          Log out
        </button>
      </section>

      <section class="hidden items-center gap-3 border-t border-[#1a1a1a] pt-5 md:flex">
        <div class="min-w-0 flex-1">
          <h2 class="font-semibold">Delete account</h2>
          <p class="text-xs text-pretty text-[#a3a3a3]">
            Removes your projects, every version and all notes. Connected agents lose access right away.
          </p>
        </div>
        <button type="button" class="settings-danger inline-flex h-9 shrink-0 items-center gap-[7px] px-[18px] text-[13px] font-semibold" @click="emit('delete')">
          <UIcon name="i-lucide-trash-2" class="size-3.5" />
          Delete account
        </button>
      </section>
    </div>
  </div>
</template>

<style>
input.settings-field {
  border-radius: 10px !important;
  background: transparent;
  box-shadow: inset 0 0 0 1px #262626 !important;
  outline: none !important;
}

input.settings-field:focus,
input.settings-field:focus-visible {
  box-shadow: inset 0 0 0 1px #0011ff !important;
}

@media (min-width: 768px) {
  input.settings-field {
    border-radius: 8px !important;
  }
}

button.settings-upgrade,
button.settings-upgrade-block,
button.settings-upgrade *,
button.settings-upgrade-block * {
  color: #0a0a0a !important;
}

button.settings-upgrade,
button.settings-upgrade-block {
  border: 0;
  background: #fafafa;
}

button.settings-upgrade {
  border-radius: 8px !important;
}

button.settings-upgrade-block {
  border-radius: 12px !important;
}

button.settings-upgrade:hover,
button.settings-upgrade-block:hover {
  background: #ffffff;
}

button.settings-quiet {
  border: 0;
  border-radius: 8px !important;
  background: #262626;
  color: #fafafa;
}

button.settings-quiet:hover {
  background: #2e2e2e;
}

@media (max-width: 767px) {
  button.settings-quiet {
    border-radius: 10px !important;
  }
}

button.settings-danger {
  border: 0;
  border-radius: 9px !important;
  background: #dc2626;
  color: #ffffff;
}

button.settings-danger:hover {
  background: #ef4444;
}
</style>
