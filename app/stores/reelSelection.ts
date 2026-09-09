import { defineStore } from "pinia";

export const useReelSelectionStore = defineStore("reelSelection", () => {
  const selectedIds = ref<Set<string>>(new Set());
  const titles = ref<Record<string, string>>({});

  const count = computed(() => selectedIds.value.size);
  const hasSelection = computed(() => count.value > 0);

  const selectedTitles = computed(() => {
    return [...selectedIds.value].map(
      (reelId) => titles.value[reelId] || "Untitled reel",
    );
  });

  function isSelected(reelId: string): boolean {
    return selectedIds.value.has(reelId);
  }

  function toggle(reelId: string, title?: string): void {
    const nextIds = new Set(selectedIds.value);
    const nextTitles = { ...titles.value };

    if (nextIds.has(reelId)) {
      nextIds.delete(reelId);
      delete nextTitles[reelId];
    } else {
      nextIds.add(reelId);

      if (title?.trim()) {
        nextTitles[reelId] = title.trim();
      }
    }

    selectedIds.value = nextIds;
    titles.value = nextTitles;
  }

  function remove(reelId: string): void {
    if (!selectedIds.value.has(reelId)) {
      return;
    }

    const nextIds = new Set(selectedIds.value);
    const nextTitles = { ...titles.value };

    nextIds.delete(reelId);
    delete nextTitles[reelId];

    selectedIds.value = nextIds;
    titles.value = nextTitles;
  }

  function clear(): void {
    selectedIds.value = new Set();
    titles.value = {};
  }

  return {
    selectedIds,
    titles,
    count,
    hasSelection,
    selectedTitles,
    isSelected,
    toggle,
    remove,
    clear,
  };
});
