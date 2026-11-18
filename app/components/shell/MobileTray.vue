<script setup lang="ts">
import { useMe } from "~/features/auth/queries";
import { isWorkspaceSection, workspaceHome } from "#shared/workspacePaths";

/**
 * Phone chrome (04 · 06): the floating menu · search pill on the left, the blue + on the right.
 * + opens the create overlay: the page dims nearly to black, New project and the two upload choices rise in one
 * after another above the button, and + turns into ×. Each choice opens the system picker right
 * away (it has to happen inside the tap), then hands the files to New project.
 */
const route = useRoute();
const { data: user } = useMe();
const { menuOpen, createOpen, searchOpen, openNewProject, openNewProjectWith } = useAppChrome();

const createItems = [
  { kind: "new", label: "New project", detail: "Name it, add your video and assets", icon: "i-lucide-folder-plus" },
  { kind: "files", label: "Upload files", detail: "Video, B-roll, images, sound", icon: "i-lucide-file" },
  { kind: "folder", label: "Upload folder", detail: "Everything for one project at once", icon: "i-lucide-folder" },
] as const;

// Mounted vs shown: the overlay mounts, then shows a frame later so it can animate in; on close
// it stops showing first and unmounts once the fade has finished.
const mounted = ref(false);
const shown = ref(false);
const CLOSE_MS = 440;
let closeTimer: ReturnType<typeof setTimeout> | undefined;

const fileInput = ref<HTMLInputElement | null>(null);
const folderInput = ref<HTMLInputElement | null>(null);

watch(
  createOpen,
  (open) => {
    clearTimeout(closeTimer);

    if (open) {
      menuOpen.value = false;
      mounted.value = true;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (createOpen.value) {
          shown.value = true;
        }
      }));
      return;
    }

    shown.value = false;
    closeTimer = setTimeout(() => (mounted.value = false), CLOSE_MS);
  },
  { immediate: true },
);

function toggleCreate(): void {
  createOpen.value = !createOpen.value;
}

function pick(kind: "new" | "files" | "folder"): void {
  if (kind === "new") {
    createOpen.value = false;
    openNewProject();
    return;
  }

  (kind === "folder" ? folderInput : fileInput).value?.click();
}

function onPicked(kind: "files" | "folder", event: Event): void {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = "";

  if (files.length === 0) {
    return;
  }

  // iOS has no folder picker and returns plain files: treat those as files.
  const isFolder = kind === "folder" && files.some((file) => file.webkitRelativePath.includes("/"));
  openNewProjectWith({ kind: isFolder ? "folder" : "files", files });
}

const slug = computed(() => user.value?.workspaceSlug ?? "");

// Any bottom sheet (vaul drawers, and the few hand-built ones marked data-app-sheet) covers this chrome.
const sheetUp = ref(false);

function syncSheet(): void {
  sheetUp.value = document.querySelector('[data-vaul-drawer][data-vaul-drawer-direction="bottom"], [data-app-sheet]') !== null;
}

watch(sheetUp, (up) => {
  if (up) {
    createOpen.value = false;
  }
});

async function openSearch(): Promise<void> {
  if (slug.value && !isWorkspaceSection(route.path, slug.value, "home")) {
    await navigateTo(workspaceHome(slug.value));
  }

  searchOpen.value = true;
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === "Escape" && createOpen.value) {
    createOpen.value = false;
  }
}

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
  syncSheet();
  const sheets = new MutationObserver(syncSheet);
  sheets.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-state", "data-vaul-drawer-direction", "data-app-sheet"],
  });
  onScopeDispose(() => sheets.disconnect());
});
onBeforeUnmount(() => {
  clearTimeout(closeTimer);
  window.removeEventListener("keydown", onKeydown);
  createOpen.value = false;
});
</script>

<template>
  <Teleport to="body">
    <div class="md:hidden">
      <input ref="fileInput" type="file" class="hidden" multiple accept="video/*,image/*,audio/*" @change="onPicked('files', $event)" />
      <input ref="folderInput" type="file" class="hidden" multiple webkitdirectory @change="onPicked('folder', $event)" />

      <template v-if="mounted">
        <div
          class="tray-scrim fixed inset-0 z-[70] backdrop-blur-[8px]"
          :class="shown ? 'opacity-100' : 'opacity-0'"
          aria-hidden="true"
          @click="createOpen = false"
        />
        <div class="tray-list fixed inset-x-5 z-[75] flex flex-col gap-1.5" role="menu" aria-label="Create">
          <button
            v-for="(item, index) in createItems"
            :key="item.kind"
            type="button"
            role="menuitem"
            class="tray-row flex h-[60px] items-center gap-4 text-left outline-none"
            :class="shown ? 'is-in' : ''"
            :style="{ '--i': index }"
            @click="pick(item.kind)"
          >
            <span class="flex size-[50px] shrink-0 items-center justify-center rounded-full bg-hairline text-fg shadow-[inset_0_0_0_1px_var(--av-line-2)]">
              <UIcon :name="item.icon" class="size-5" />
            </span>
            <span class="flex flex-col leading-[1.3]">
              <span class="text-base font-medium text-fg">{{ item.label }}</span>
              <span class="text-[13px] text-fg-4">{{ item.detail }}</span>
            </span>
          </button>
        </div>
      </template>

      <div class="tray-bar pointer-events-none fixed inset-x-5 z-40 flex items-center">
        <div
          class="tray-cluster flex items-center gap-1 rounded-full p-2 shadow-[inset_0_0_0_1px_var(--av-line),0_12px_30px_rgb(0_0_0/0.35)] backdrop-blur-[20px]"
          :class="shown || menuOpen || sheetUp ? 'pointer-events-none opacity-0' : 'pointer-events-auto opacity-100'"
        >
          <button type="button" aria-label="Menu" class="tray-btn" @click="menuOpen = true">
            <UIcon name="i-lucide-menu" class="size-[22px]" />
          </button>
          <button type="button" aria-label="Search" class="tray-btn" @click="openSearch">
            <UIcon name="i-lucide-search" class="size-[21px]" />
          </button>
        </div>
      </div>

      <button
        type="button"
        class="tray-fab fixed right-5 z-[80] flex size-16 items-center justify-center rounded-full bg-[#0011ff] text-white shadow-[0_12px_30px_rgba(0,17,255,0.35),0_4px_12px_rgba(0,0,0,0.5)] outline-none active:scale-95"
        :class="menuOpen || sheetUp ? 'pointer-events-none opacity-0' : ''"
        :inert="menuOpen || sheetUp || undefined"
        :aria-label="createOpen ? 'Close' : 'New project'"
        :aria-expanded="createOpen"
        @click="toggleCreate"
      >
        <UIcon name="i-lucide-plus" class="tray-plus size-[26px]" :class="shown ? 'rotate-45' : ''" />
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
/* The pill and + sit 34px up on a home-indicator phone, 20px elsewhere. */
.tray-bar,
.tray-fab {
  bottom: max(20px, env(safe-area-inset-bottom, 0px));
}

.tray-bar {
  height: 64px;
}

/* Rows stack upward from 20px above the +. */
.tray-list {
  bottom: calc(max(20px, env(safe-area-inset-bottom, 0px)) + 84px);
}

.tray-cluster {
  background: color-mix(in srgb, var(--av-well) 82%, transparent);
}

.tray-btn {
  display: flex;
  width: 48px;
  height: 48px;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  color: var(--av-fg);
  outline: none;
}

.tray-btn:active {
  background: color-mix(in srgb, var(--av-fg) 8%, transparent);
}

.tray-scrim {
  background: color-mix(in srgb, var(--av-page) 94%, transparent);
}

.tray-scrim,
.tray-cluster {
  transition: opacity 420ms cubic-bezier(0.16, 1, 0.3, 1);
}

/* The menu (05) slides over the page: the pill and + fade out under it and back after. */
.tray-fab {
  transition:
    scale 160ms ease-out,
    opacity 300ms cubic-bezier(0.16, 1, 0.3, 1);
}

.tray-plus {
  transition: rotate 420ms cubic-bezier(0.16, 1, 0.3, 1);
}

/* Rows rise in one after another, 70ms apart (as in the PHP app), and drop out together. */
.tray-row {
  opacity: 0;
  translate: 0 18px;
  transition:
    opacity 180ms ease-in,
    translate 180ms ease-in;
}

.tray-row.is-in {
  opacity: 1;
  translate: 0 0;
  transition:
    opacity 560ms cubic-bezier(0.16, 1, 0.3, 1),
    translate 560ms cubic-bezier(0.16, 1, 0.3, 1);
  transition-delay: calc(var(--i) * 70ms);
}

@media (prefers-reduced-motion: reduce) {
  .tray-scrim,
  .tray-cluster,
  .tray-plus,
  .tray-fab,
  .tray-row,
  .tray-row.is-in {
    transition: none;
  }
}
</style>
