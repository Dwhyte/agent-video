<template>
  <span aria-hidden="true" class="fade-arc block shrink-0 rounded-full motion-safe:animate-spin" />
</template>

<style scoped>
.fade-arc {
  background: conic-gradient(from 36deg, transparent 8%, currentColor 94%, transparent 94%);
  mask: radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px));
}
</style>
