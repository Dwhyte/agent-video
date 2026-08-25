<script setup lang="ts">
import AppPaperDialog from "~/components/adaptive/AppPaperDialog.vue";
import { useCreateSheet } from "~/composables/useCreateSheet";

const { $trpc } = useNuxtApp();
const router = useRouter();
const {
  projectOpen,
  closeProjectDialog,
  projectDialogStayOnReels,
  setDestinationProjectId,
  notifyProjectCreated,
} = useCreateSheet();

const projectName = ref("");
const saveError = ref<string | null>(null);
const isSaving = ref(false);

const canSave = computed(
  () => projectName.value.trim() !== "" && !isSaving.value,
);

watch(projectOpen, (open) => {
  if (open) {
    projectName.value = "";
    saveError.value = null;
  }
});

async function handleSave(): Promise<void> {
  if (!canSave.value) {
    return;
  }

  saveError.value = null;
  isSaving.value = true;

  try {
    const created = await $trpc.projects.create.mutate({
      name: projectName.value.trim(),
    });
    closeProjectDialog();
    setDestinationProjectId(created.id);

    if (projectDialogStayOnReels.value) {
      notifyProjectCreated(created.id);
      return;
    }

    await router.push(`/project/${created.id}`);
  } catch (error) {
    saveError.value =
      error instanceof Error ? error.message : "Could not create project.";
  } finally {
    isSaving.value = false;
  }
}
</script>

<template>
  <AppPaperDialog
    v-model="projectOpen"
    title="Create new project"
    :max-width="498"
  >
    <v-text-field
      v-model="projectName"
      placeholder="Enter project name"
      :error-messages="saveError ? [saveError] : []"
      autofocus
      @keyup.enter="handleSave"
    />

    <template #footer>
      <v-btn
        variant="tonal"
        rounded="lg"
        :disabled="isSaving"
        size="large"
        @click="closeProjectDialog"
      >
        Cancel
      </v-btn>
      <v-btn
        variant="flat"
        :disabled="!canSave"
        :loading="isSaving"
        @click="handleSave"
        color="primary"
        size="large"
      >
        Save
      </v-btn>
    </template>
  </AppPaperDialog>
</template>
