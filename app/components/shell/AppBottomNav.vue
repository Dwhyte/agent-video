<script setup lang="ts">
import { useStudioUpload } from "~/composables/useStudioUpload";

const { openPicker } = useStudioUpload();

const navButtonUi = {
  base: [
    "bg-transparent text-white",
    "hover:bg-white/10 active:bg-white/15",
    "focus-visible:outline-white/25",
  ].join(" "),
  leadingIcon: "text-white",
};

const actions = [
  {
    id: "home",
    label: "Home",
    icon: "i-tabler-home",
    to: "/",
  },
  {
    id: "upload",
    label: "Upload",
    icon: "i-tabler-plus",
  },
  {
    id: "notifications",
    label: "Notifications",
    icon: "i-tabler-bell",
  },
] as const;

function onUpload(): void {
  openPicker();
}
</script>

<template>
  <nav
    class="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4"
    style="bottom: max(22px, env(safe-area-inset-bottom, 0px))"
    aria-label="Quick actions"
  >
    <div
      class="pointer-events-auto flex items-center gap-1.5 rounded-[14px] bg-neutral-950 px-1.5 py-1.5 shadow-[0_12px_30px_rgba(10,10,11,0.45)]"
    >
      <UButton
        :to="actions[0].to"
        exact
        :icon="actions[0].icon"
        color="neutral"
        variant="ghost"
        size="xl"
        square
        active-class="!bg-white/15 !text-white"
        inactive-class="!text-white"
        active-variant="ghost"
        :ui="navButtonUi"
        :aria-label="actions[0].label"
      />
      <UButton
        type="button"
        :icon="actions[1].icon"
        color="neutral"
        variant="ghost"
        size="xl"
        square
        active-variant="ghost"
        :ui="navButtonUi"
        :aria-label="actions[1].label"
        @click="onUpload"
      />
      <UButton
        :icon="actions[2].icon"
        color="neutral"
        variant="ghost"
        size="xl"
        square
      />
    </div>
  </nav>
</template>
