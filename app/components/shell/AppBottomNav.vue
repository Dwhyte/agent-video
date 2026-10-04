<script setup lang="ts">
const route = useRoute();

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
] as const;

function isActive(to: string): boolean {
  return route.path === to;
}

function onUpload(): void {
  // Stage 1: upload wiring comes in the backend pass.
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
        :icon="actions[0].icon"
        color="neutral"
        variant="ghost"
        size="lg"
        square
        class="text-white hover:bg-white/10"
        :aria-label="actions[0].label"
        :active="isActive(actions[0].to)"
      />
      <UButton
        :icon="actions[1].icon"
        color="neutral"
        variant="ghost"
        size="lg"
        square
        class="text-white hover:bg-white/10"
        :aria-label="actions[1].label"
        @click="onUpload"
      />
    </div>
  </nav>
</template>
