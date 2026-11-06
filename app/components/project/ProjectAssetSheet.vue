<script setup lang="ts">
import type { ProjectAssetView } from "~/features/review/projectPage";
import { formatTimestamp } from "~/lib/mediaPreview";
import { kindIcon } from "~/features/review/projectPage";

const props = defineProps<{
  asset: ProjectAssetView | null;
  agentName: string;
  duration: number | null;
  cutLabel: string;
  askTo: string | null;
}>();

const open = defineModel<boolean>("open", { required: true });

const emit = defineEmits<{
  download: [];
  trash: [];
}>();

const span = computed(() => {
  const asset = props.asset;

  if (!asset || asset.points.length === 0 || !props.duration) {
    return "Not used yet";
  }

  return `${asset.points.map((point) => formatTimestamp(point)).join(", ")} of ${formatTimestamp(props.duration)}`;
});

const askLabel = computed(() => {
  const name = props.agentName || "your agent";
  return props.asset?.used ? `Ask ${name} to change` : `Ask ${name} to use`;
});

function marker(time: number): string {
  if (!props.duration) {
    return "0%";
  }

  return `${Math.min(96, (time / props.duration) * 100)}%`;
}
</script>

<template>
  <UDrawer v-model:open="open" :title="asset?.filename ?? 'Asset'" :description="asset?.meta" :ui="{ content: 'bg-[#141414]' }">
    <template #body>
      <div v-if="asset" class="flex flex-col gap-4">
        <div class="relative flex min-h-48 flex-1 items-center justify-center overflow-hidden rounded-[18px] bg-[#1c1c1c]">
          <img v-if="asset.coverUrl" :src="asset.coverUrl" :alt="asset.filename" class="absolute inset-0 size-full object-cover" />
          <UIcon v-else :name="kindIcon(asset.kind)" class="size-11 text-[#3a3a3a]" />
          <span class="absolute bottom-3 left-3 flex h-6 items-center rounded-md bg-black/65 px-2 text-xs font-semibold">{{ asset.badge }}</span>
        </div>
        <div class="flex flex-col gap-2">
          <div class="flex items-baseline gap-2">
            <span class="text-[13px] font-semibold text-[#a3a3a3]">In {{ cutLabel }}</span>
            <span class="flex-1" />
            <span class="text-[13px] tabular-nums" :class="asset.used ? 'text-[#fafafa]' : 'text-[#737373]'">{{ span }}</span>
          </div>
          <div class="relative h-1.5 rounded-full bg-[#262626]">
            <span
              v-for="point in asset.points"
              :key="point"
              class="absolute top-0 bottom-0 w-2 rounded-full bg-[#6a78ff]"
              :style="{ left: marker(point) }"
            />
          </div>
        </div>
        <div class="flex gap-2">
          <UButton
            v-if="askTo"
            :to="askTo"
            color="neutral"
            variant="solid"
            class="h-12 flex-1 justify-center rounded-xl bg-[#fafafa] text-[15px] font-semibold text-[#0a0a0a]"
          >
            {{ askLabel }}
          </UButton>
          <UButton type="button" icon="i-lucide-download" color="neutral" variant="solid" square aria-label="Download" class="size-12 justify-center rounded-xl bg-[#262626]" @click="emit('download')" />
          <UButton type="button" icon="i-lucide-trash-2" color="error" variant="solid" square aria-label="Move to trash" class="size-12 justify-center rounded-xl bg-[#dc2626]" @click="emit('trash')" />
        </div>
      </div>
    </template>
  </UDrawer>
</template>
