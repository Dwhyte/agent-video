<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import type { ProjectReview } from "~/features/review/queries";
import { agentMade } from "~/features/review/projectPage";

defineProps<{
  review: ProjectReview;
  versionLabel: string;
  connectionsTo: string;
}>();

const open = defineModel<boolean>("open", { required: true });

const emit = defineEmits<{
  pick: [id: string];
}>();
</script>

<template>
  <UDrawer
    v-model:open="open"
    title="Agent for this project"
    :description="`Switching keeps all versions. The new agent picks up from ${versionLabel}.`"
    :ui="{
      content: 'bg-[#1a1a1a] text-[#fafafa]',
      title: 'text-[#fafafa]',
      description: 'text-[#a3a3a3]',
    }"
  >
    <template #body>
      <div class="flex flex-col gap-0.5">
        <button
          v-for="connection in review.connections"
          :key="connection.id"
          type="button"
          class="flex h-[60px] items-center gap-3 rounded-xl px-3 text-start"
          :class="connection.id === review.project.agentConnectionId ? 'bg-[#242424]' : undefined"
          @click="emit('pick', connection.id)"
        >
          <span class="flex size-8 items-center justify-center rounded-[9px] bg-[#fafafa]">
            <AgentMark :kind="connection.kind" size="row" surface="light" />
          </span>
          <span class="min-w-0 flex-1 leading-snug">
            <span class="block font-medium text-[#fafafa]">{{ connection.name }}</span>
            <span class="block text-[13px] text-[#737373]">{{ agentMade(review, connection.id) }}</span>
          </span>
          <span
            class="size-[22px] rounded-full"
            :class="connection.id === review.project.agentConnectionId ? 'bg-[#6a78ff] shadow-[inset_0_0_0_6px_#6a78ff]' : 'shadow-[inset_0_0_0_1.5px_#737373]'"
          />
        </button>
      </div>
      <div class="mt-3 flex flex-col items-center gap-1.5">
        <UButton :to="connectionsTo" color="neutral" variant="solid" icon="i-lucide-plus" class="h-12 w-full justify-center rounded-xl bg-[#fafafa] text-[15px] font-semibold text-[#0a0a0a]">
          Connect new agent
        </UButton>
        <UButton :to="connectionsTo" color="neutral" variant="ghost" class="h-10 text-sm font-medium text-[#a3a3a3]">
          Manage connections
        </UButton>
      </div>
    </template>
  </UDrawer>
</template>
