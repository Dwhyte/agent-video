<script setup lang="ts">
const props = defineProps<{
  state: "pending" | "processing";
  startedAt: number;
}>();

const now = ref(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;

onMounted(() => {
  timer = setInterval(() => {
    now.value = Date.now();
  }, 1000);
});

onBeforeUnmount(() => {
  if (timer) {
    clearInterval(timer);
  }
});

const elapsed = computed(() => {
  const seconds = Math.max(0, Math.floor((now.value - props.startedAt) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
});

const steps = computed(() => [
  { label: "Queued", done: props.state === "processing", active: props.state === "pending" },
  { label: "Making the preview", done: false, active: props.state === "processing" },
  { label: "Ready", done: false, active: false },
]);
</script>

<template>
  <div class="absolute inset-0" role="status" aria-live="polite">
    <span class="preview-ring" :class="state === 'pending' ? 'opacity-50' : undefined" aria-hidden="true">
      <span class="preview-ring-spin" />
    </span>
    <div class="absolute inset-0 flex flex-col items-center justify-center gap-[18px]">
      <span class="text-[34px] font-semibold tracking-[-0.03em] tabular-nums">{{ elapsed }}</span>
      <div class="flex flex-col gap-2">
        <span
          v-for="step in steps"
          :key="step.label"
          class="flex items-center gap-[9px] text-[13px]"
          :class="step.done ? 'text-[#a3a3a3]' : step.active ? 'text-[#fafafa]' : 'text-[#525252]'"
        >
          <UIcon
            :name="step.done ? 'i-lucide-circle-check' : step.active ? 'i-lucide-circle-dot' : 'i-lucide-circle'"
            class="size-3.5"
            :class="step.done ? 'text-[#4ade80]' : step.active ? 'text-[#6a78ff]' : 'text-[#404040]'"
          />
          {{ step.label }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.preview-ring {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1.5px;
  overflow: hidden;
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  transition: opacity 0.3s;
}

.preview-ring-spin {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 250%;
  aspect-ratio: 1;
  translate: -50% -50%;
  background: conic-gradient(from 0deg, transparent 0deg, transparent 250deg, #6a78ff 340deg, #c7cdff 360deg);
  animation: preview-spin 1.8s linear infinite;
}

@keyframes preview-spin {
  to {
    rotate: 360deg;
  }
}

@media (prefers-reduced-motion: reduce) {
  .preview-ring-spin {
    animation-duration: 6s;
  }
}
</style>
