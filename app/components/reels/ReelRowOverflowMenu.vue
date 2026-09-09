<script setup lang="ts">
import IconifyIcon from "~/components/IconifyIcon.vue";
import AppFloatingSurface from "~/components/ui/AppFloatingSurface.vue";
import { useSnackbar } from "~/composables/useSnackbar";
import { cn } from "@/lib/utils";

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

const menuOpen = ref(false);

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
  menuOpen.value = false;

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
    <AppFloatingSurface
      v-model="menuOpen"
      location="bottom end"
      :offset="6"
    >
      <template #trigger="{ props: activatorProps }">
        <slot name="activator" :props="activatorProps">
          <button
            type="button"
            v-bind="activatorProps"
            class="reel-row-overflow-btn inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground"
            aria-label="More actions"
          >
            <IconifyIcon name="lucide:ellipsis-vertical" class="size-4" />
          </button>
        </slot>
      </template>

      <template #content>
        <div class="app-floating-menu min-w-[240px] py-1">
          <button
            v-for="action in primaryActions"
            :key="action.id"
            type="button"
            class="reel-row-overflow-item app-floating-menu-item mx-1 gap-2.5 font-medium"
            :disabled="action.id === 'run-signature' && busy"
            @click.stop="handleAction(action)"
          >
            <span
              :class="[
                action.squareClass,
                action.iconClass,
                'flex size-7 shrink-0 items-center justify-center rounded-lg',
              ]"
              aria-hidden="true"
            >
              <IconifyIcon
                :name="
                  action.id === 'run-signature' && busy
                    ? 'lucide:loader-circle'
                    : action.icon
                "
                :class="
                  cn(
                    'size-3.5',
                    action.id === 'run-signature' && busy && 'animate-spin',
                  )
                "
              />
            </span>
            <span class="flex min-w-0 flex-1 items-center justify-between gap-2">
              <span class="min-w-0 truncate text-[13px]">{{ action.label }}</span>
              <span
                v-if="action.meta"
                class="text-muted-faint shrink-0 text-[10.5px] font-medium"
              >
                {{ action.meta }}
              </span>
            </span>
          </button>

          <div class="my-1 h-px bg-border" role="separator" />

          <button
            type="button"
            class="reel-row-overflow-item reel-row-overflow-item--destructive app-floating-menu-item mx-1 gap-2.5 font-medium"
            @click.stop="handleAction(deleteAction)"
          >
            <span
              :class="[
                deleteAction.squareClass,
                deleteAction.iconClass,
                'flex size-7 shrink-0 items-center justify-center rounded-lg',
              ]"
              aria-hidden="true"
            >
              <IconifyIcon :name="deleteAction.icon" class="size-3.5" />
            </span>
            <span class="text-[13px]">{{ deleteAction.label }}</span>
          </button>
        </div>
      </template>
    </AppFloatingSurface>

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
  background-color: var(--muted);
}

.reel-row-overflow-item:hover {
  background-color: var(--muted);
}

.reel-row-overflow-item--destructive:hover {
  background-color: var(--error-soft);
}

@media (prefers-reduced-motion: reduce) {
  .animate-spin {
    animation: none;
  }
}
</style>
