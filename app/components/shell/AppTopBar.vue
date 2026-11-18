<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import CrumbBar from "~/components/shell/CrumbBar.vue";
import type { AppTopBar, AppTopBarTitleTool } from "~/composables/useAppChrome";
import { createMenuItems } from "~/composables/useAppChrome";
import { workspaceHome } from "#shared/workspacePaths";

const props = defineProps<{
  topBar: Exclude<AppTopBar, { kind: "hidden" }>;
}>();

const {
  activeTab,
  projectView,
  projectQuery,
  projectSort,
  openNewProject,
  onCreateAction,
  requestProjectSettings,
  setProjectView,
  toggleProjectSort,
} = useAppChrome();

const route = useRoute();
const settingsHome = computed(() => {
  const slug = String(route.params.workspace ?? "");
  return slug ? workspaceHome(slug) : "/";
});

const filterRoot = ref<HTMLElement | null>(null);

function focusFilter(): void {
  filterRoot.value?.querySelector("input")?.focus();
}

function onWindowKeydown(event: KeyboardEvent): void {
  if (!tools.value.has("filter")) {
    return;
  }

  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "f") {
    event.preventDefault();
    focusFilter();
  }
}

onMounted(() => {
  window.addEventListener("keydown", onWindowKeydown);
});

onUnmounted(() => {
  window.removeEventListener("keydown", onWindowKeydown);
});

const tools = computed(
  () =>
    new Set<AppTopBarTitleTool>(
      props.topBar.kind === "title" ? props.topBar.tools : [],
    ),
);

const menuItems = computed(() => [
  createMenuItems.map((item) => ({
    label: item.label,
    description: item.detail,
    icon: item.icon,
    onSelect: () => onCreateAction(item.action),
  })),
]);
</script>

<template>
  <div v-if="topBar.kind === 'project'" class="hidden md:block">
    <CrumbBar :history="false" :title="topBar.name" icon="i-lucide-folder" :fallback="topBar.homeTo">
    <UButton
      v-if="topBar.agent"
      type="button"
      color="neutral"
      variant="ghost"
      size="xs"
      :aria-label="topBar.agent.name"
      class="h-7 shrink-0 gap-1.5 px-2 text-xs text-fg-3"
      @click="requestProjectSettings"
    >
      <AgentMark :kind="topBar.agent.kind" size="row" />
      <span class="truncate font-medium text-fg-2">{{ topBar.agent.name }}</span>
      <span>{{ topBar.agent.detail }}</span>
    </UButton>
    <span v-else-if="topBar.emptyAgent" class="shrink-0 text-xs text-fg-4">{{ topBar.emptyAgent }}</span>
    </CrumbBar>
  </div>
  <div v-else-if="topBar.kind === 'settings'" class="hidden md:block">
    <CrumbBar title="Settings" icon="i-lucide-settings" :fallback="settingsHome">
    <span class="hidden max-w-[40%] shrink-0 truncate text-xs text-fg-4 sm:inline">{{ topBar.email }}</span>
    </CrumbBar>
  </div>
  <header
    v-else-if="topBar.kind === 'title'"
    class="hidden h-11 shrink-0 items-center gap-1.5 border-b border-subtle bg-page px-5 md:flex"
  >
    <h1
      class="shrink-0 pe-2.5 text-sm leading-none font-semibold text-fg"
    >
      {{ topBar.label }}
    </h1>
    <div
      v-if="topBar.tabs?.length"
      class="hidden items-center md:flex"
      role="tablist"
      aria-label="Project status"
    >
      <UButton
        v-for="tab in topBar.tabs"
        :key="tab.id"
        type="button"
        color="neutral"
        variant="ghost"
        size="xs"
        role="tab"
        :aria-selected="activeTab === tab.id"
        class="chrome-tab rounded-chrome-sm"
        :class="activeTab === tab.id ? 'chrome-tab-on' : undefined"
        @click="activeTab = tab.id"
      >
        <span>{{ tab.label }}</span>
        <span class="chrome-count">{{ tab.count }}</span>
      </UButton>
    </div>
    <div class="hidden min-w-0 flex-1 items-center justify-end gap-1.5 md:flex">
      <div v-if="tools.has('filter')" ref="filterRoot" class="w-[200px]">
        <UInput
          v-model="projectQuery"
          icon="i-lucide-search"
          placeholder="Filter projects"
          aria-label="Filter projects"
          size="xs"
          variant="none"
          color="neutral"
          class="w-full"
          :ui="{
            base: 'chrome-filter rounded-chrome ps-[29px] pe-8 ring-0 placeholder:text-fg-4 focus:ring-0 focus-visible:ring-0',
            leading: 'ps-[9px]',
            leadingIcon: 'chrome-icon-13 text-fg-4',
            trailing: 'pe-[9px]',
          }"
        >
          <template #trailing>
            <span class="text-[11px] leading-none text-fg-5">⌘F</span>
          </template>
        </UInput>
      </div>
      <UButton
        v-if="tools.has('sort')"
        type="button"
        icon="i-lucide-arrow-down-up"
        color="neutral"
        variant="ghost"
        size="xs"
        square
        :aria-label="
          projectSort === 'updated' ? 'Sort by name' : 'Sort by last updated'
        "
        class="chrome-tool rounded-chrome"
        :ui="{ leadingIcon: 'chrome-icon-14' }"
        @click="toggleProjectSort"
      />
      <div
        v-if="tools.has('view')"
        class="flex h-7 items-center gap-0.5 rounded-chrome bg-well p-0.5"
        role="group"
        aria-label="Layout"
      >
        <UButton
          type="button"
          icon="i-lucide-layout-grid"
          color="neutral"
          variant="ghost"
          size="xs"
          square
          aria-label="Grid view"
          :aria-pressed="projectView === 'grid'"
          class="chrome-segment rounded-chrome-xs"
          :class="projectView === 'grid' ? 'chrome-segment-on' : undefined"
          :ui="{ leadingIcon: 'chrome-icon-13' }"
          @click="setProjectView('grid')"
        />
        <UButton
          type="button"
          icon="i-lucide-list"
          color="neutral"
          variant="ghost"
          size="xs"
          square
          aria-label="List view"
          :aria-pressed="projectView === 'list'"
          class="chrome-segment rounded-chrome-xs"
          :class="projectView === 'list' ? 'chrome-segment-on' : undefined"
          :ui="{ leadingIcon: 'chrome-icon-13' }"
          @click="setProjectView('list')"
        />
      </div>
      <div
        v-if="tools.has('new-project')"
        class="ml-1 flex h-7 items-center rounded-chrome bg-fg text-page"
      >
        <UButton
          type="button"
          color="neutral"
          variant="ghost"
          size="xs"
          icon="i-lucide-plus"
          class="chrome-on-light chrome-create rounded-chrome-none"
          :ui="{
            base: 'h-7 gap-[5px] ps-2.5 pe-2',
            leadingIcon: 'chrome-icon-14',
          }"
          @click="openNewProject"
        >
          New project
        </UButton>
        <span class="h-3.5 w-px shrink-0 bg-fg-2" />
        <UDropdownMenu
          :items="menuItems"
          :content="{ align: 'end', side: 'bottom', sideOffset: 6 }"
          :ui="{
            content:
              'w-[300px] rounded-chrome-menu bg-well p-1.5 shadow-[inset_0_0_0_1px_var(--av-line),0_16px_40px_rgba(0,0,0,0.6)] ring-0',
            viewport: 'divide-y-0',
            group: 'p-0',
            item: 'chrome-menu-item rounded-chrome text-fg data-highlighted:bg-hairline before:rounded-chrome',
            itemLabel: 'text-[13px] font-medium text-fg',
            itemDescription: 'text-xs text-fg-4',
            itemTrailing: 'hidden',
          }"
        >
          <UButton
            type="button"
            icon="i-lucide-chevron-down"
            color="neutral"
            variant="ghost"
            size="xs"
            square
            aria-label="More ways to start"
            class="chrome-on-light chrome-chevron rounded-chrome-none"
            :ui="{
              base: 'h-7 w-[26px] justify-center p-0',
              leadingIcon: 'chrome-icon-14',
            }"
          />
          <template #item-leading="{ item }">
            <span
              class="flex size-7 shrink-0 items-center justify-center rounded-chrome-sm bg-hairline text-fg-2"
            >
              <UIcon :name="item.icon" class="chrome-icon-14" />
            </span>
          </template>
        </UDropdownMenu>
      </div>
    </div>
  </header>
</template>
