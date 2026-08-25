<script setup lang="ts">
import { useSnackbar } from "~/composables/useSnackbar";

type OverflowAction = {
  label: string;
  icon: string;
  squareClass: string;
  iconClass: string;
};

const actions: OverflowAction[] = [
  {
    label: "Run signature again",
    icon: "lucide:play",
    squareClass: "bg-primary-soft",
    iconClass: "text-primary",
  },
  {
    label: "Recut from sources",
    icon: "lucide:refresh-cw",
    squareClass: "bg-warning-soft",
    iconClass: "text-warning",
  },
  {
    label: "Export file",
    icon: "lucide:download",
    squareClass: "bg-success-soft",
    iconClass: "text-success",
  },
  {
    label: "Copy post caption",
    icon: "lucide:copy",
    squareClass: "bg-source-bing-soft",
    iconClass: "text-source-bing",
  },
  {
    label: "Schedule instead…",
    icon: "lucide:calendar",
    squareClass: "bg-error-soft",
    iconClass: "text-error",
  },
];

const { showSnackbar } = useSnackbar();

function handleAction(event: MouseEvent): void {
  event.stopPropagation();
  showSnackbar("Coming soon");
}
</script>

<template>
  <v-menu location="bottom end" offset="6" :close-on-content-click="true">
    <template #activator="{ props: activatorProps }">
      <v-btn
        v-bind="activatorProps"
        variant="text"
        rounded="lg"
        density="comfortable"
        class="reel-row-overflow-btn text-muted-foreground shrink-0"
        icon="lucide:ellipsis-vertical"
        aria-label="More actions"
        @click.stop
      />
    </template>

    <v-card flat rounded="lg" min-width="240" class="overflow-hidden">
      <v-list class="bg-transparent py-1!" density="compact" :lines="false">
        <v-list-item
          v-for="action in actions"
          :key="action.label"
          rounded="lg"
          class="reel-row-overflow-item mx-1 text-foreground"
          @click="handleAction"
        >
          <template #prepend>
            <span
              :class="[
                action.squareClass,
                action.iconClass,
                'flex size-5 shrink-0 items-center justify-center rounded-md',
              ]"
              aria-hidden="true"
            >
              <v-icon :icon="action.icon" size="14" />
            </span>
          </template>
          <v-list-item-title class="text-[13px] font-medium">
            {{ action.label }}
          </v-list-item-title>
        </v-list-item>
      </v-list>
    </v-card>
  </v-menu>
</template>

<style scoped>
.reel-row-overflow-btn:hover {
  background-color: var(--muted) !important;
}

.reel-row-overflow-item :deep(.v-list-item__prepend) {
  width: 20px;
  margin-inline-end: 10px !important;
}

.reel-row-overflow-item :deep(.v-list-item__prepend > .v-list-item__spacer) {
  display: none;
}
</style>
