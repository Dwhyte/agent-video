<script setup lang="ts">
import { useSnackbar } from "~/composables/useSnackbar";

type OverflowActionId =
  | "run-signature"
  | "recut"
  | "export"
  | "copy-caption"
  | "schedule";

type OverflowAction = {
  id: OverflowActionId;
  label: string;
  icon: string;
  squareClass: string;
  iconClass: string;
};

defineProps<{
  busy?: boolean;
}>();

const emit = defineEmits<{
  "run-signature": [];
}>();

const actions: OverflowAction[] = [
  {
    id: "run-signature",
    label: "Run signature again",
    icon: "solar:play-bold",
    squareClass: "bg-primary-soft",
    iconClass: "text-ramp-400",
  },
  {
    id: "recut",
    label: "Recut from sources",
    icon: "octicon:loop-16",
    squareClass: "bg-warning-soft",
    iconClass: "text-muted-foreground",
  },
  {
    id: "export",
    label: "Export file",
    icon: "ph:download-duotone",
    squareClass: "bg-muted",
    iconClass: "text-muted-foreground",
  },
  {
    id: "copy-caption",
    label: "Copy post caption",
    icon: "boxicons:copy-filled",
    squareClass: "bg-muted",
    iconClass: "text-muted-foreground",
  },
  {
    id: "schedule",
    label: "Schedule instead…",
    icon: "fluent:calendar-16-filled",
    squareClass: "bg-muted",
    iconClass: "text-muted-foreground",
  },
];

const { showSnackbar } = useSnackbar();

function handleAction(action: OverflowAction): void {
  if (action.id === "run-signature") {
    emit("run-signature");
    return;
  }

  showSnackbar("Coming soon…");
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
          :key="action.id"
          rounded="lg"
          class="reel-row-overflow-item mx-1 text-foreground"
          :disabled="action.id === 'run-signature' && busy"
          @click.stop="handleAction(action)"
        >
          <template #prepend>
            <span
              :class="[
                action.squareClass,
                action.iconClass,
                'flex size-7 shrink-0 items-center justify-center rounded-lg',
              ]"
              aria-hidden="true"
            >
              <v-icon
                :icon="
                  action.id === 'run-signature' && busy
                    ? 'lucide:loader-circle'
                    : action.icon
                "
                size="14"
                :class="{
                  'animate-spin': action.id === 'run-signature' && busy,
                }"
              />
            </span>
          </template>
          <v-list-item-title class="font-medium">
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
  width: 28px;
  margin-inline-end: 10px !important;
}

.reel-row-overflow-item :deep(.v-list-item__prepend > .v-list-item__spacer) {
  display: none;
}

.reel-row-overflow-item :deep(.v-list-item-title) {
  font-size: 13px;
}

.reel-row-overflow-item:hover {
  background-color: var(--muted) !important;
}

.reel-row-overflow-item :deep(.v-btn__overlay),
.reel-row-overflow-item :deep(.v-list-item__overlay) {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .animate-spin {
    animation: none;
  }
}
</style>
