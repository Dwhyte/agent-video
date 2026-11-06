<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import type { ProjectReview } from "~/features/review/queries";
import { agentMade } from "~/features/review/projectPage";

const props = defineProps<{
  review: ProjectReview;
  name: string;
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

const currentId = computed(() => props.review.project.agentConnectionId);
const current = computed(() => props.review.connections.find((connection) => connection.id === currentId.value) ?? null);
</script>

<template>
  <div class="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-8 md:py-7">
    <div class="flex max-w-[640px] flex-col gap-8">
      <section class="flex flex-col gap-2.5">
        <div class="hidden flex-col gap-0.5 md:flex">
          <h2 class="font-semibold">Agent</h2>
          <p class="text-xs text-[#a3a3a3]">Makes the edits and new versions in this project. You can switch any time and keep all your versions. The new agent picks up from {{ review.versions.find((version) => version.isLatest)?.label ?? "the latest cut" }}.</p>
        </div>
        <div class="hidden flex-col gap-0.5 rounded-xl bg-[#141414] p-1 shadow-[inset_0_0_0_1px_#222] md:flex">
          <button
            v-for="connection in review.connections"
            :key="connection.id"
            type="button"
            class="flex h-12 items-center gap-2.5 rounded-[9px] px-2.5 text-start hover:bg-[#1a1a1a]"
            :class="connection.id === currentId ? 'bg-[#1a1a1a]' : undefined"
            @click="emit('pick', connection.id)"
          >
            <span class="flex size-7 items-center justify-center rounded-lg bg-[#fafafa]">
              <AgentMark :kind="connection.kind" size="row" surface="light" />
            </span>
            <span class="min-w-0 flex-1 leading-snug">
              <span class="block font-medium">{{ connection.name }}</span>
              <span class="block text-xs text-[#737373]">{{ agentMade(review, connection.id) }}</span>
            </span>
            <span
              class="size-[18px] rounded-full"
              :class="connection.id === currentId ? 'shadow-[inset_0_0_0_5px_#6a78ff]' : 'shadow-[inset_0_0_0_1.5px_#404040]'"
            />
          </button>
          <div class="mx-1.5 my-0.5 h-px bg-[#222]" />
          <NuxtLink :to="connectionsTo" class="flex h-10 items-center gap-2.5 rounded-[9px] px-2.5 no-underline hover:bg-[#1a1a1a]">
            <span class="flex size-7 items-center justify-center rounded-lg shadow-[inset_0_0_0_1px_#2a2a2a]">
              <UIcon name="i-lucide-plus" class="size-3.5" />
            </span>
            <span class="flex-1 font-medium text-[#6a78ff]">Connect a new agent</span>
            <span class="flex items-center gap-1 text-xs text-[#737373]">
              Agent connections
              <UIcon name="i-lucide-arrow-up-right" class="size-3" />
            </span>
          </NuxtLink>
        </div>

        <div class="flex flex-col gap-3 md:hidden">
          <div>
            <h2 class="font-semibold">Agent</h2>
            <p class="text-[13px] text-[#a3a3a3]">Makes the edits and new versions here. Switching keeps all versions.</p>
          </div>
          <div v-if="current" class="flex items-center gap-3">
            <AgentMark :kind="current.kind" size="header" />
            <span class="min-w-0 flex-1 leading-snug">
              <span class="block font-medium">{{ current.name }}</span>
              <span class="block text-[13px] text-[#737373]">{{ agentMade(review, current.id) }}</span>
            </span>
            <UButton type="button" color="neutral" variant="solid" class="h-9 rounded-[10px] bg-[#262626] px-3.5" @click="emit('change')">
              Change
            </UButton>
          </div>
          <UButton v-else type="button" color="neutral" variant="solid" class="h-11 rounded-xl bg-[#262626]" @click="emit('change')">
            Choose an agent
          </UButton>
          <NuxtLink :to="connectionsTo" class="flex items-center gap-1.5 text-[13px] text-[#6a78ff] no-underline">
            <UIcon name="i-lucide-plug" class="size-3.5" />
            <span class="underline decoration-[#6a78ff]/40 underline-offset-[3px]">Manage agent connections</span>
          </NuxtLink>
        </div>
      </section>

      <label class="flex flex-col gap-2">
        <span class="font-semibold">{{ desktop ? "Name" : "Project name" }}</span>
        <UInput
          :model-value="name"
          size="lg"
          color="neutral"
          variant="outline"
          class="w-full"
          :ui="{ base: 'h-12 rounded-xl bg-[#141414] text-base ring-[#2a2a2a] md:h-[34px] md:rounded-lg md:text-[13px] md:ring-[#262626]' }"
          @update:model-value="emit('update:name', String($event ?? ''))"
          @blur="emit('rename')"
          @keydown.enter="emit('rename')"
        />
      </label>

      <section class="flex flex-col gap-3 border-t border-[#1a1a1a] pt-5 md:flex-row md:items-center">
        <div class="flex-1">
          <h2 class="font-semibold">Delete project</h2>
          <p class="text-xs text-[#a3a3a3] md:text-xs">Moves the project, its versions and its {{ assetCount }} assets to trash.</p>
        </div>
        <UButton
          type="button"
          icon="i-lucide-trash-2"
          color="error"
          variant="solid"
          class="h-12 justify-center rounded-xl bg-[#dc2626] hover:bg-[#ef4444] md:h-9 md:w-auto md:rounded-[9px]"
          @click="emit('remove')"
        >
          Delete project
        </UButton>
      </section>
    </div>
  </div>
</template>
