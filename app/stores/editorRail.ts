import { defineStore } from "pinia";

export const useEditorRailStore = defineStore("editorRail", () => {
  const open = ref(true);

  function toggle(): void {
    open.value = !open.value;
  }

  function setOpen(next: boolean): void {
    open.value = next;
  }

  function close(): void {
    open.value = false;
  }

  return {
    open,
    toggle,
    setOpen,
    close,
  };
});
