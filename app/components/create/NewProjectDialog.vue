<script setup lang="ts">
import AppActionButton from '~/components/AppActionButton.vue'
import AppPaperDialog from '~/components/adaptive/AppPaperDialog.vue'
import IconifyIcon from '~/components/IconifyIcon.vue'
import { useCreateSheet } from '~/composables/useCreateSheet'

const { $trpc } = useNuxtApp()
const { projectOpen, closeProjectDialog } = useCreateSheet()

const projectName = ref('')
const saveError = ref<string | null>(null)
const isSaving = ref(false)

const canSave = computed(
  () => projectName.value.trim() !== '' && !isSaving.value,
)

watch(projectOpen, (open) => {
  if (open) {
    projectName.value = ''
    saveError.value = null
  }
})

async function handleSave(): Promise<void> {
  if (!canSave.value) {
    return
  }

  saveError.value = null
  isSaving.value = true

  try {
    await $trpc.projects.create.mutate({
      name: projectName.value.trim(),
    })
    closeProjectDialog()
  } catch (error) {
    saveError.value =
      error instanceof Error ? error.message : 'Could not create project.'
  } finally {
    isSaving.value = false
  }
}
</script>

<template>
  <AppPaperDialog v-model="projectOpen" title="New project" :max-width="440">
    <template #titleIcon>
      <IconifyIcon name="lucide:folder-plus" class="size-[18px] text-[#111111]" />
    </template>

    <v-text-field
      v-model="projectName"
      label="Project name"
      placeholder="Grocery series"
      variant="outlined"
      rounded="lg"
      density="comfortable"
      hide-details="auto"
      :error-messages="saveError ? [saveError] : []"
      autofocus
      @keyup.enter="handleSave"
    />

    <template #footer>
      <v-btn
        variant="outlined"
        rounded="lg"
        :disabled="isSaving"
        @click="closeProjectDialog"
      >
        Cancel
      </v-btn>
      <AppActionButton
        :block="false"
        :disabled="!canSave"
        :loading="isSaving"
        @click="handleSave"
      >
        Save
      </AppActionButton>
    </template>
  </AppPaperDialog>
</template>
