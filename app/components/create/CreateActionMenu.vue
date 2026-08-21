<script setup lang="ts">
import IconifyIcon from "~/components/IconifyIcon.vue";

const emit = defineEmits<{
  upload: [];
  newProject: [];
}>();

type ActionRow = {
  id: string;
  label: string;
  icon: string;
  disabled?: boolean;
};

const actions: ActionRow[] = [
  {
    id: "upload",
    label: "Upload footage",
    icon: "lucide:upload",
  },
  {
    id: "link",
    label: "Paste a link",
    icon: "lucide:link",
    disabled: true,
  },
  {
    id: "project",
    label: "New project",
    icon: "lucide:folder-plus",
  },
];

const STAGGER_STEP_MS = 45;

function onAction(action: ActionRow): void {
  if (action.disabled) {
    return;
  }

  if (action.id === "upload") {
    emit("upload");
  }

  if (action.id === "project") {
    emit("newProject");
  }
}

function itemDelay(index: number): string {
  return `${(actions.length - 1 - index) * STAGGER_STEP_MS}ms`;
}
</script>

<template>
  <v-list class="create-action-list" bg-color="transparent" :lines="false">
    <v-list-item
      v-for="(action, index) in actions"
      :key="action.id"
      class="create-action-item"
      :class="{ 'create-action-item--disabled': action.disabled }"
      :disabled="action.disabled"
      rounded="xl"
      :style="{ animationDelay: itemDelay(index) }"
      @click="onAction(action)"
    >
      <template #prepend>
        <div
          class="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground"
          :class="{ 'text-muted-foreground': action.disabled }"
        >
          <IconifyIcon :name="action.icon" class="size-5" />
        </div>
      </template>

      <v-list-item-title class="create-action-label">
        {{ action.label }}
      </v-list-item-title>

      <template v-if="action.disabled" #append>
        <IconifyIcon name="lucide:lock" class="size-4 text-muted-foreground" />
      </template>
    </v-list-item>
  </v-list>
</template>
