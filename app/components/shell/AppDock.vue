<script setup lang="ts">
import { useCreateStudioProject } from "~/features/studio/mutations";
import { toUserMessage } from "~/lib/toUserMessage";

const { newProjectOpen, openNewProject } = useAppChrome();
const createProjectMutation = useCreateStudioProject();
const toast = useToast();

const menuOpen = ref(false);
const name = ref("");

const createItems = [
  {
    label: "New project",
    detail: "Name it, add your video and assets",
    icon: "i-tabler-folder-plus",
  },
  {
    label: "Upload a folder",
    detail: "Reel + B-roll + images + audio, grouped",
    icon: "i-tabler-folder-up",
  },
  {
    label: "Add to a project",
    detail: "Drop more assets into an existing one",
    icon: "i-tabler-plus",
  },
  {
    label: "Paste a link",
    detail: "Drive, Dropbox, Frame.io",
    icon: "i-tabler-link",
  },
] as const;

const canCreate = computed(
  () => name.value.trim() !== "" && !createProjectMutation.isLoading.value,
);

function closeMenu(): void {
  menuOpen.value = false;
}

function onCreateItem(label: (typeof createItems)[number]["label"]): void {
  closeMenu();

  if (label === "New project") {
    openNewProject();
  }
}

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

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === "Escape") {
    closeMenu();
  }
}

watch(menuOpen, (open) => {
  if (open) {
    window.addEventListener("keydown", onKeyDown);
    return;
  }

  window.removeEventListener("keydown", onKeyDown);
});

onScopeDispose(() => {
  window.removeEventListener("keydown", onKeyDown);
});
</script>

<template>
  <div
    v-if="menuOpen"
    class="fixed inset-0 z-40 bg-default/40 backdrop-blur-sm"
    @click="closeMenu"
  />
  <div
    v-if="menuOpen"
    class="pointer-events-none fixed inset-x-0 bottom-[18vh] z-50 flex justify-center"
  >
    <div class="pointer-events-auto flex flex-col items-start gap-2" @click.stop>
      <button
        v-for="item in createItems"
        :key="item.label"
        type="button"
        class="flex h-[70px] items-center gap-3 rounded-lg pr-5 pl-3 text-left hover:bg-elevated"
        @click="onCreateItem(item.label)"
      >
        <span class="flex size-11 shrink-0 items-center justify-center rounded-full bg-elevated text-default ring ring-accented">
          <UIcon :name="item.icon" class="size-5" />
        </span>
        <span class="flex flex-col leading-snug whitespace-nowrap">
          <span class="text-[15px] font-medium">{{ item.label }}</span>
          <span class="text-[13px] text-muted">{{ item.detail }}</span>
        </span>
      </button>
    </div>
  </div>

  <div
    class="pointer-events-none fixed inset-x-0 bottom-[22px] z-30 flex justify-center"
    :class="menuOpen ? 'opacity-0' : 'opacity-100'"
  >
    <div class="pointer-events-auto flex items-center gap-0.5 rounded-full bg-inverted p-1.5 text-inverted shadow-lg">
      <UButton
        type="button"
        icon="i-tabler-plus"
        color="neutral"
        variant="ghost"
        square
        aria-label="New"
        class="text-inverted hover:bg-default/10"
        @click="menuOpen = true"
      />
      <UButton
        type="button"
        icon="i-tabler-search"
        color="neutral"
        variant="ghost"
        square
        aria-label="Search"
        class="text-inverted hover:bg-default/10"
      />
      <UButton
        type="button"
        icon="i-tabler-mood-smile"
        color="success"
        variant="solid"
        square
        aria-label="Agent"
      />
    </div>
  </div>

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
