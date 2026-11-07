<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import type { ProjectReview } from "~/features/review/queries";
import { agentMade } from "~/features/review/projectPage";

const props = defineProps<{
  review: ProjectReview;
  name: string;
  saving: boolean;
  assetCount: number;
  connectionsTo: string;
  desktop: boolean;
}>();

const emit = defineEmits<{
  "update:name": [string];
  rename: [];
  pick: [id: string];
  remove: [];
  change: [];
}>();

const catalog = [
  { kind: "claude", name: "Claude" },
  { kind: "grok", name: "Grok" },
  { kind: "chatgpt", name: "ChatGPT" },
] as const;

const currentId = computed(() => props.review.project.agentConnectionId);
const current = computed(() => props.review.connections.find((connection) => connection.id === currentId.value) ?? null);
const hasConnections = computed(() => props.review.connections.length > 0);
const latest = computed(() => props.review.versions.find((version) => version.isLatest) ?? null);
const agentDescription = computed(() => {
  if (!hasConnections.value) {
    return "Makes the edits and new versions in this project. Connect one to get your first cut. You can switch later and keep every version.";
  }

  if (!latest.value) {
    return "Makes the edits and new versions in this project. You can switch any time and keep all your versions.";
  }

  return `Makes the edits and new versions in this project. You can switch any time and keep all your versions. The new agent picks up from ${latest.value.label}.`;
});
const phoneAgentDescription = computed(() => {
  if (current.value) {
    return "Makes the edits and new versions here. Switching keeps all versions.";
  }

  if (!hasConnections.value) {
    return "Connect one to get your first cut. You can switch later and keep every version.";
  }

  return "Pick one for this project. You can switch any time and keep all versions.";
});
const phoneNullDetail = computed(() => {
  const connections = props.review.connections;

  if (connections.length === 1) {
    return `${connections[0]?.name ?? "An agent"} is connected`;
  }

  return `${connections.length} agents connected`;
});
const deleteDescription = computed(() => {
  if (props.review.versions.length === 0 && props.assetCount === 0) {
    return "Moves the project to trash.";
  }

  const assets = `${props.assetCount} ${props.assetCount === 1 ? "asset" : "assets"}`;

  return `Moves the project, its versions and its ${assets} to trash.`;
});
const fieldClass = computed(() => {
  const padding = props.saving ? "ps-2.5 pe-8" : "px-2.5";
  const phonePadding = props.saving ? "ps-3.5 pe-9" : "px-3.5";

  return props.desktop
    ? `project-settings-field h-[34px] border-0 bg-transparent ${padding} text-sm text-[#fafafa] ring-0`
    : `project-settings-field h-12 border-0 bg-[#141414] ${phonePadding} text-base text-[#fafafa] ring-0`;
});
</script>

<template>
  <div class="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-8 md:pt-7 md:pb-10">
    <div class="flex max-w-[640px] flex-col gap-7 md:gap-8">
      <section class="flex flex-col gap-2.5">
        <div class="hidden flex-col gap-2.5 md:flex">
          <div class="flex items-end gap-4">
            <div class="flex min-w-0 flex-1 flex-col gap-0.5">
              <h2 class="font-semibold">Agent</h2>
              <p class="text-xs text-pretty text-[#a3a3a3]">{{ agentDescription }}</p>
            </div>
            <NuxtLink
              :to="connectionsTo"
              class="flex shrink-0 items-center gap-1 text-xs text-[#a3a3a3] no-underline hover:text-[#fafafa]"
            >
              Agent connections
              <UIcon name="i-lucide-arrow-up-right" class="size-3" />
            </NuxtLink>
          </div>

          <div class="mt-1.5 grid grid-cols-4 gap-2.5">
            <template v-if="hasConnections">
              <button
                v-for="connection in review.connections"
                :key="connection.id"
                type="button"
                class="relative flex min-h-28 flex-col justify-between gap-3.5 rounded-[12px] p-3.5 text-start"
                :class="
                  connection.id === currentId
                    ? 'bg-[#141414] shadow-[inset_0_0_0_1.5px_#fafafa]'
                    : 'bg-transparent shadow-[inset_0_0_0_1px_#222222] hover:shadow-[inset_0_0_0_1px_#525252]'
                "
                @click="emit('pick', connection.id)"
              >
                <span class="flex size-8 items-center justify-center rounded-[9px] bg-[#fafafa]">
                  <AgentMark :kind="connection.kind" size="row" surface="light" />
                </span>
                <span
                  v-if="connection.id === currentId"
                  class="absolute top-3 right-3 flex size-[18px] items-center justify-center rounded-[9px] bg-[#fafafa] text-[#0a0a0a]"
                >
                  <UIcon name="i-lucide-check" class="size-3" />
                </span>
                <span class="flex flex-col leading-snug">
                  <span class="font-medium">{{ connection.name }}</span>
                  <span class="text-pretty text-xs text-[#737373]">{{ agentMade(review, connection.id) }}</span>
                </span>
              </button>
              <NuxtLink
                :to="connectionsTo"
                class="flex min-h-28 flex-col justify-between gap-3.5 rounded-[12px] border border-dashed border-[#2e2e2e] p-3.5 text-[#d4d4d4] no-underline hover:border-[#525252] hover:bg-[#121212] hover:text-[#fafafa]"
              >
                <span class="flex size-8 items-center justify-center rounded-[9px] text-[#a3a3a3] shadow-[inset_0_0_0_1px_#333333]">
                  <UIcon name="i-lucide-plus" class="size-4" />
                </span>
                <span class="flex flex-col leading-snug">
                  <span class="font-medium">Connect agent</span>
                  <span class="text-xs text-[#737373]">Add another</span>
                </span>
              </NuxtLink>
            </template>
            <template v-else>
            <NuxtLink
              v-for="agent in catalog"
              :key="agent.kind"
              :to="connectionsTo"
              class="relative flex min-h-28 flex-col justify-between gap-3.5 rounded-[12px] bg-transparent p-3.5 no-underline shadow-[inset_0_0_0_1px_#222222] hover:shadow-[inset_0_0_0_1px_#525252]"
            >
              <span class="flex size-8 items-center justify-center rounded-[9px] bg-[#fafafa]">
                <AgentMark :kind="agent.kind" size="row" surface="light" class="opacity-55" />
              </span>
              <span class="absolute top-3 right-3 flex h-6 items-center rounded-[7px] bg-[#262626] px-2.5 text-xs font-medium text-[#fafafa]">
                Connect
              </span>
              <span class="flex flex-col leading-snug">
                <span class="font-medium text-[#fafafa]">{{ agent.name }}</span>
                <span class="text-xs text-[#737373]">Not connected</span>
              </span>
            </NuxtLink>
            </template>
          </div>
        </div>

        <div class="flex flex-col gap-3 md:hidden">
          <div>
            <h2 class="font-semibold">Agent</h2>
            <p class="text-[13px] text-pretty text-[#a3a3a3]">{{ phoneAgentDescription }}</p>
          </div>
          <div v-if="current" class="flex items-center gap-3">
            <AgentMark :kind="current.kind" size="header" />
            <span class="min-w-0 flex-1 leading-snug">
              <span class="block font-medium">{{ current.name }}</span>
              <span class="block text-[13px] text-[#737373]">{{ agentMade(review, current.id) }}</span>
            </span>
            <UButton
              type="button"
              color="neutral"
              variant="solid"
              class="project-settings-change h-9 bg-[#262626] px-3.5 text-sm font-medium"
              @click="emit('change')"
            >
              Change
            </UButton>
          </div>
          <button v-else-if="hasConnections" type="button" class="flex items-center gap-3 text-start" @click="emit('change')">
            <span class="flex shrink-0 -space-x-1.5">
              <span
                v-for="connection in review.connections.slice(0, 3)"
                :key="connection.id"
                class="flex size-8 items-center justify-center rounded-[9px] bg-[#fafafa] ring-2 ring-[#0a0a0a]"
              >
                <AgentMark :kind="connection.kind" size="row" surface="light" />
              </span>
            </span>
            <span class="min-w-0 flex-1 leading-snug">
              <span class="block font-medium">Choose an agent</span>
              <span class="block text-[13px] text-[#737373]">{{ phoneNullDetail }}</span>
            </span>
            <span class="project-settings-change flex h-9 items-center bg-[#262626] px-3.5 text-sm font-medium text-[#fafafa]">Choose</span>
          </button>
          <button
            v-else
            type="button"
            class="flex items-center gap-3 rounded-[12px] border border-dashed border-[#2e2e2e] px-3.5 py-3 text-start"
            @click="emit('change')"
          >
            <span class="flex size-8 items-center justify-center rounded-[9px] text-[#a3a3a3] shadow-[inset_0_0_0_1px_#333333]">
              <UIcon name="i-lucide-plus" class="size-4" />
            </span>
            <span class="min-w-0 flex-1 leading-snug">
              <span class="block font-medium">Connect an agent</span>
              <span class="block text-[13px] text-[#737373]">None connected yet</span>
            </span>
          </button>
          <NuxtLink :to="connectionsTo" class="flex items-center gap-1.5 text-[13px] text-[#6a78ff] no-underline">
            <UIcon name="i-lucide-plug" class="size-3.5" />
            <span class="underline decoration-[#6a78ff]/40 underline-offset-[3px]">Manage agent connections</span>
          </NuxtLink>
        </div>
      </section>

      <label class="flex flex-col gap-2 border-t border-[#1a1a1a] pt-5 md:gap-2.5">
        <span class="font-semibold">{{ desktop ? "Name" : "Project name" }}</span>
        <UInput
          :model-value="name"
          :loading="saving"
          trailing
          loading-icon="i-lucide-loader-circle"
          size="lg"
          color="neutral"
          variant="outline"
          class="w-full"
          :ui="{
            root: 'bg-transparent',
            base: fieldClass,
            trailing: 'pe-2.5',
            trailingIcon: 'size-4 animate-spin text-[#a3a3a3]',
          }"
          @update:model-value="emit('update:name', String($event ?? ''))"
          @blur="emit('rename')"
          @keydown.enter="emit('rename')"
        />
      </label>

      <section class="flex flex-col gap-3 border-t border-[#1a1a1a] pt-5 md:flex-row md:items-center md:gap-3">
        <div class="min-w-0 flex-1">
          <h2 class="font-semibold">Delete project</h2>
          <p class="text-[13px] text-[#a3a3a3] md:text-xs">{{ deleteDescription }}</p>
        </div>
        <UButton
          type="button"
          icon="i-lucide-trash-2"
          color="error"
          variant="solid"
          class="project-settings-delete h-12 w-full justify-center bg-[#dc2626] text-[15px] font-semibold text-white hover:bg-[#ef4444] md:h-9 md:w-auto md:gap-[7px] md:px-[18px] md:text-[13px]"
          :ui="{ leadingIcon: desktop ? 'size-3.5' : 'size-[17px]' }"
          @click="emit('remove')"
        >
          Delete project
        </UButton>
      </section>
    </div>
  </div>
</template>

<style>
input.project-settings-field {
  border-radius: 12px !important;
  box-shadow: inset 0 0 0 1px #2a2a2a !important;
  outline: none !important;
}

input.project-settings-field:focus,
input.project-settings-field:focus-visible {
  box-shadow: inset 0 0 0 1px #0011ff !important;
  outline: none !important;
}

button.project-settings-delete,
button.project-settings-delete * {
  color: #ffffff !important;
}

button.project-settings-delete {
  border-radius: 12px !important;
}

.project-settings-change {
  border-radius: 10px !important;
}

@media (min-width: 768px) {
  input.project-settings-field {
    border-radius: 8px !important;
    box-shadow: inset 0 0 0 1px #262626 !important;
  }

  input.project-settings-field:focus,
  input.project-settings-field:focus-visible {
    box-shadow: inset 0 0 0 1px #0011ff !important;
  }

  button.project-settings-delete {
    border-radius: 9px !important;
  }
}
</style>
