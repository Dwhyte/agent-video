<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import type { AppTopBar, AppTopBarTitleTool } from "~/composables/useAppChrome";
import { createMenuItems } from "~/composables/useAppChrome";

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
  <header
    v-if="topBar.kind === 'project'"
    class="flex h-11 shrink-0 items-center gap-2 border-b border-[#1a1a1a] bg-[#0a0a0a] py-2 md:py-0 px-3 md:px-5"
  >
    <NuxtLink
      :to="topBar.homeTo"
      aria-label="Back to projects"
      class="chrome-back rounded-chrome no-underline"
    >
      <UIcon name="i-lucide-arrow-left" class="size-4" />
    </NuxtLink>
    <NuxtLink
      :to="topBar.homeTo"
      class="shrink-0 text-sm font-medium text-[#a3a3a3] no-underline hover:text-[#fafafa]"
    >
      Projects
    </NuxtLink>
    <span class="text-sm text-[#525252]">/</span>
    <span
      class="min-w-0 flex-1 truncate text-sm font-semibold text-[#fafafa]"
      >{{ topBar.name }}</span
    >
    <UButton
      v-if="topBar.agent"
      type="button"
      color="neutral"
      variant="ghost"
      size="xs"
      :aria-label="topBar.agent.name"
      class="size-7 shrink-0 justify-center gap-1.5 rounded-lg px-0 text-xs text-[#a3a3a3] md:h-7 md:w-auto md:shrink-0 md:px-2"
      @click="requestProjectSettings"
    >
      <AgentMark :kind="topBar.agent.kind" size="row" />
      <span class="hidden truncate font-medium text-[#d4d4d4] md:inline">{{
        topBar.agent.name
      }}</span>
      <span class="hidden md:inline">{{ topBar.agent.detail }}</span>
    </UButton>
    <template v-else-if="topBar.emptyAgent">
      <button
        type="button"
        class="flex size-7 shrink-0 items-center justify-center rounded-chrome text-[#a3a3a3] md:hidden"
        :aria-label="topBar.emptyAgent"
        @click="requestProjectSettings"
      >
        <UIcon name="i-lucide-unplug" class="size-4" />
      </button>
      <span class="hidden shrink-0 text-xs text-[#737373] md:inline">{{
        topBar.emptyAgent
      }}</span>
    </template>
  </header>
  <header
    v-else-if="topBar.kind === 'settings'"
    class="hidden h-11 shrink-0 items-center gap-2 border-b border-[#1a1a1a] bg-[#0a0a0a] px-5 md:flex"
  >
    <span class="shrink-0 text-sm font-medium text-[#a3a3a3]">Settings</span>
    <span class="text-sm text-[#525252]">/</span>
    <span class="min-w-0 flex-1 truncate text-sm font-semibold text-[#fafafa]">{{ topBar.section }}</span>
    <span class="hidden max-w-[40%] shrink-0 truncate text-xs text-[#737373] sm:inline">{{ topBar.email }}</span>
  </header>
  <header
    v-else-if="topBar.kind === 'title'"
    class="flex h-11 shrink-0 items-center gap-1.5 border-b border-[#1a1a1a] bg-[#0a0a0a] px-5"
  >
    <h1
      class="shrink-0 pe-2.5 text-sm leading-none font-semibold text-[#fafafa]"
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
            base: 'chrome-filter rounded-chrome ps-[29px] pe-8 ring-0 placeholder:text-[#737373] focus:ring-0 focus-visible:ring-0',
            leading: 'ps-[9px]',
            leadingIcon: 'chrome-icon-13 text-[#737373]',
            trailing: 'pe-[9px]',
          }"
        >
          <template #trailing>
            <span class="text-[11px] leading-none text-[#525252]">⌘F</span>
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
        class="flex h-7 items-center gap-0.5 rounded-chrome bg-[#141414] p-0.5"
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
        class="ml-1 flex h-7 items-center rounded-chrome bg-[#fafafa] text-[#0a0a0a]"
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
        <span class="h-3.5 w-px shrink-0 bg-[#d4d4d4]" />
        <UDropdownMenu
          :items="menuItems"
          :content="{ align: 'end', side: 'bottom', sideOffset: 6 }"
          :ui="{
            content:
              'w-[300px] rounded-chrome-menu bg-[#141414] p-1.5 shadow-[inset_0_0_0_1px_#262626,0_16px_40px_rgba(0,0,0,0.6)] ring-0',
            viewport: 'divide-y-0',
            group: 'p-0',
            item: 'chrome-menu-item rounded-chrome text-[#fafafa] data-highlighted:bg-[#1f1f1f] before:rounded-chrome',
            itemLabel: 'text-[13px] font-medium text-[#fafafa]',
            itemDescription: 'text-xs text-[#737373]',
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
              class="flex size-7 shrink-0 items-center justify-center rounded-chrome-sm bg-[#1f1f1f] text-[#d4d4d4]"
            >
              <UIcon :name="item.icon" class="chrome-icon-14" />
            </span>
          </template>
        </UDropdownMenu>
      </div>
    </div>
  </header>
</template>
