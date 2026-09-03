<script setup lang="ts">
import { useSnackbar } from "~/composables/useSnackbar";

type OverflowActionId =
  | "run-signature"
  | "recut"
  | "export"
  | "copy-caption"
  | "schedule"
  | "delete";

type OverflowAction = {
  id: OverflowActionId;
  label: string;
  icon: string;
  squareClass: string;
  iconClass: string;
  meta?: string;
  destructive?: boolean;
};

defineProps<{
  busy?: boolean;
  reelTitle?: string;
}>();

const emit = defineEmits<{
  "run-signature": [];
  delete: [];
}>();

const primaryActions: OverflowAction[] = [
  {
    id: "run-signature",
    label: "Run signature again",
    icon: "lucide:play",
    squareClass: "bg-primary-soft",
    iconClass: "text-info",
  },
  {
    id: "recut",
    label: "Recut from sources",
    icon: "lucide:refresh-cw",
    squareClass: "bg-warning-soft",
    iconClass: "text-warning",
  },
  {
    id: "export",
    label: "Export file",
    icon: "lucide:download",
    squareClass: "bg-success-soft",
    iconClass: "text-success",
    meta: "9:16 · 1080p",
  },
  {
    id: "copy-caption",
    label: "Copy post caption",
    icon: "lucide:copy",
    squareClass: "bg-primary-soft",
    iconClass: "text-primary",
  },
  {
    id: "schedule",
    label: "Schedule instead…",
    icon: "lucide:calendar",
    squareClass: "bg-muted",
    iconClass: "text-muted-foreground",
  },
];

const deleteAction: OverflowAction = {
  id: "delete",
  label: "Delete reel",
  icon: "lucide:trash-2",
  squareClass: "bg-error-soft",
  iconClass: "text-error",
  destructive: true,
};

const { showSnackbar } = useSnackbar();

const confirmOpen = ref(false);

function handleAction(action: OverflowAction): void {
  if (action.id === "run-signature") {
    emit("run-signature");

    return;
  }

  if (action.id === "delete") {
    confirmOpen.value = true;

    return;
  }

  showSnackbar("Coming soon…");
}

function cancelDelete(): void {
  confirmOpen.value = false;
}

function confirmDelete(): void {
  confirmOpen.value = false;
  emit("delete");
}
</script>

<template>
  <div>
    <v-menu
      location="bottom end"
      offset="6"
      :close-on-content-click="true"
      attach="#app"
    >
      <template #activator="{ props: activatorProps }">
        <slot name="activator" :props="activatorProps">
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
        </slot>
      </template>

      <v-card flat rounded="lg" min-width="240" class="overflow-hidden">
        <v-list class="bg-transparent py-1!" density="compact" :lines="false">
          <v-list-item
            v-for="action in primaryActions"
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
            <v-list-item-title
              class="flex min-w-0 items-center justify-between gap-2 font-medium"
            >
              <span class="min-w-0 truncate">{{ action.label }}</span>
              <span
                v-if="action.meta"
                class="text-muted-faint shrink-0 text-[10.5px] font-medium"
              >
                {{ action.meta }}
              </span>
            </v-list-item-title>
          </v-list-item>

          <v-divider class="my-1" />

          <v-list-item
            rounded="lg"
            class="reel-row-overflow-item reel-row-overflow-item--destructive mx-1 text-foreground"
            @click.stop="handleAction(deleteAction)"
          >
            <template #prepend>
              <span
                :class="[
                  deleteAction.squareClass,
                  deleteAction.iconClass,
                  'flex size-7 shrink-0 items-center justify-center rounded-lg',
                ]"
                aria-hidden="true"
              >
                <v-icon :icon="deleteAction.icon" size="14" />
              </span>
            </template>
            <v-list-item-title class="font-medium">
              {{ deleteAction.label }}
            </v-list-item-title>
          </v-list-item>
        </v-list>
      </v-card>
    </v-menu>

    <v-dialog
      v-model="confirmOpen"
      max-width="400"
      persistent
      scrim="rgba(0, 0, 0, 0.45)"
    >
      <v-card class="rounded-2xl bg-white">
        <v-card-text class="px-5 pb-2 pt-5">
          <p class="text-lg font-semibold tracking-tight text-[#111111]">
            Delete reel?
          </p>
          <p class="text-muted-foreground text-body-sm mt-2 leading-relaxed">
            <span class="text-foreground font-medium">{{
              reelTitle || "This reel"
            }}</span>
            will move to Recently deleted. You can restore it from there.
          </p>
        </v-card-text>
        <v-card-actions class="px-5 pb-5 pt-2">
          <v-btn variant="tonal" rounded="lg" @click="cancelDelete"
            >Cancel</v-btn
          >
          <v-spacer />
          <v-btn color="error" variant="flat" rounded="lg" @click="confirmDelete"
            >Delete reel</v-btn
          >
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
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

.reel-row-overflow-item--destructive:hover {
  background-color: var(--error-soft) !important;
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
