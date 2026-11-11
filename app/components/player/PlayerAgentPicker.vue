<script setup lang="ts">
import { UDrawer, UModal } from "#components";
import AgentMark from "~/components/onboarding/AgentMark.vue";
import { connectionPlatform } from "~/features/review/projectPage";

/**
 * "Pick agent": a second drawer over the thread drawer on the phone, a modal on desktop.
 * Picking sets the project's agent and, when notes are waiting, sends them to it.
 */
const props = defineProps<{
  desktop: boolean;
  connections: { id: string; name: string; kind: string }[];
  connectionsTo: string;
  /** Notes waiting in the first batch. */
  count: number;
  picking: string | null;
}>();

const open = defineModel<boolean>("open", { default: false });
const emit = defineEmits<{ choose: [connectionId: string] }>();

const title = computed(() => {
  if (props.count === 0) {
    return "Who gets your notes?";
  }

  return `Send ${props.count === 1 ? "1 note" : `${props.count} notes`} to…`;
});

const modalUi = {
  overlay: "bg-black/70",
  content:
    "w-[min(440px,calc(100vw-2rem))]! max-w-none! divide-y-0 gap-0 overflow-hidden rounded-[16px]! bg-[#141414]! p-0! shadow-[inset_0_0_0_1px_#2a2a2a,0_30px_80px_rgba(0,0,0,0.6)]! ring-0!",
  header: "min-h-0! items-start gap-3 border-0! px-4! pt-4! pb-3!",
  title: "text-[15px]! font-semibold! text-[#fafafa]!",
  description: "mt-0.5 text-xs! text-[#a3a3a3]!",
  body: "px-4! pt-0! pb-2!",
  footer: "border-0! px-4! pt-1! pb-4!",
};

const drawerUi = {
  // Above the thread drawer (z-30) and the fixed composer bar (z-40).
  overlay: "z-50 bg-black/60",
  content: "z-50 bg-[#1a1a1a]! text-[#fafafa] ring-0! rounded-t-[20px]!",
  handle: "mt-2 !h-1 !w-9 !bg-[#404040]",
  container: "gap-3! px-4! pt-3! pb-[max(20px,env(safe-area-inset-bottom))]!",
  header: "min-h-0!",
  title: "text-[15px]! font-semibold! text-[#fafafa]!",
  description: "mt-0.5 text-xs! text-[#a3a3a3]!",
  footer: "p-0!",
};
</script>

<template>
  <component
    :is="desktop ? UModal : UDrawer"
    v-model:open="open"
    :title="title"
    description="This becomes the project's agent. You can switch later in Settings."
    :ui="desktop ? modalUi : drawerUi"
  >
    <template #body>
      <div class="flex flex-col gap-2">
        <button
          v-for="connection in connections"
          :key="connection.id"
          type="button"
          class="flex min-h-14 items-center gap-3 rounded-[12px] bg-[#111111] px-3 py-2.5 text-left shadow-[inset_0_0_0_1px_#262626] transition-colors hover:bg-[#1f1f1f] disabled:opacity-60"
          :disabled="picking !== null"
          @click="emit('choose', connection.id)"
        >
          <span class="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[#fafafa]">
            <AgentMark :kind="connection.kind" size="well" surface="light" />
          </span>
          <span class="flex min-w-0 flex-1 flex-col leading-[1.35]">
            <span class="truncate text-[13px] font-semibold">{{ connection.name }}</span>
            <span class="truncate text-xs text-[#737373]">{{ connectionPlatform(connection.kind) }} · Connected</span>
          </span>
          <UIcon
            :name="picking === connection.id ? 'i-lucide-loader-circle' : count ? 'i-lucide-send' : 'i-lucide-chevron-right'"
            class="size-4 shrink-0 text-[#a3a3a3]"
            :class="picking === connection.id ? 'animate-spin' : ''"
          />
        </button>
        <p v-if="connections.length === 0" class="py-2 text-[13px] text-[#a3a3a3]">
          No agents connected yet. Connect one and it shows up here.
        </p>
      </div>
    </template>
    <template #footer>
      <UButton
        :to="connectionsTo"
        color="neutral"
        variant="outline"
        icon="i-lucide-plus"
        class="h-11 w-full justify-center bg-transparent text-[13px] font-medium text-[#fafafa] ring-[#333333] hover:bg-[#1f1f1f]"
      >
        {{ connections.length ? "Connect another agent" : "Connect an agent" }}
      </UButton>
    </template>
  </component>
</template>
