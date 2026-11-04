<script setup lang="ts">
import { useCreateStudioProject } from "~/features/studio/mutations";
import { toUserMessage } from "~/lib/toUserMessage";

const { newProjectOpen } = useAppChrome();
const createProjectMutation = useCreateStudioProject();
const toast = useToast();

const name = ref("");

const canCreate = computed(
  () => name.value.trim() !== "" && !createProjectMutation.isLoading.value,
);

async function createProject(): Promise<void> {
  const trimmed = name.value.trim();

  if (trimmed === "" || createProjectMutation.isLoading.value) {
    return;
  }

  try {
    await createProjectMutation.mutateAsync(trimmed);
    name.value = "";
    newProjectOpen.value = false;
  } catch (error) {
    toast.add({
      title: toUserMessage(error, "Could not create the project."),
      color: "error",
    });
  }
}
</script>

<template>
  <UModal
    v-model:open="newProjectOpen"
    title="New project"
    :ui="{ footer: 'justify-end' }"
  >
    <template #body>
      <UInput
        v-model="name"
        placeholder="Project name"
        aria-label="Project name"
        class="w-full"
        autofocus
        @keyup.enter="createProject"
      />
    </template>
    <template #footer="{ close }">
      <UButton
        color="neutral"
        variant="outline"
        @click="close"
      >
        Cancel
      </UButton>
      <UButton
        color="primary"
        variant="solid"
        :loading="createProjectMutation.isLoading.value"
        :disabled="!canCreate"
        @click="createProject"
      >
        Create
      </UButton>
    </template>
  </UModal>
</template>
