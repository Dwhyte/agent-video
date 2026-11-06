<script setup lang="ts">
import type { AssetFilter, AssetSort } from "~/features/review/projectPage";
import { kindIcon } from "~/features/review/projectPage";

const props = defineProps<{
  counts: Record<AssetFilter, number>;
  selected: AssetFilter[];
  usedOnly: boolean;
  sort: AssetSort;
  resultCount: number;
  usedLabel: string;
}>();

const open = defineModel<boolean>("open", { required: true });

const emit = defineEmits<{
  toggleType: [AssetFilter];
  "update:usedOnly": [boolean];
  "update:sort": [AssetSort];
  clear: [];
}>();

const types: { id: AssetFilter; label: string }[] = [
  { id: "all", label: "All types" },
  { id: "broll", label: "B-roll" },
  { id: "image", label: "Images" },
  { id: "audio", label: "Audio" },
  { id: "gif", label: "GIFs" },
];

const sorts: { id: AssetSort; label: string }[] = [
  { id: "new", label: "Newest" },
  { id: "old", label: "Oldest" },
  { id: "name", label: "Name" },
];

function checked(id: AssetFilter): boolean {
  return id === "all" ? props.selected.length === 0 : props.selected.includes(id);
}
</script>

<template>
  <UDrawer v-model:open="open" title="Filter and sort" :ui="{ content: 'bg-[#1a1a1a]' }">
    <template #body>
      <div class="flex flex-col gap-4">
        <div>
          <p class="px-1 text-[13px] font-semibold text-[#a3a3a3]">Type</p>
          <button
            v-for="type in types"
            :key="type.id"
            type="button"
            class="flex h-[46px] w-full items-center gap-3 px-1 text-start"
            @click="emit('toggleType', type.id)"
          >
            <UIcon :name="type.id === 'all' ? 'i-lucide-layers' : kindIcon(type.id === 'broll' ? 'broll' : type.id)" class="size-[17px] w-5 text-[#a3a3a3]" />
            <span class="flex-1">{{ type.label }}</span>
            <span class="me-1 text-[13px] text-[#737373]">{{ counts[type.id] }}</span>
            <span
              class="flex size-6 items-center justify-center rounded-md"
              :class="checked(type.id) ? 'bg-[#0011ff]' : 'shadow-[inset_0_0_0_1.5px_#525252]'"
            >
              <UIcon v-if="checked(type.id)" name="i-lucide-check" class="size-3.5 text-white" />
            </span>
          </button>
        </div>
        <button type="button" class="flex h-[46px] items-center gap-3 px-1" @click="emit('update:usedOnly', !usedOnly)">
          <span class="flex-1 text-start">Only show what's in {{ usedLabel }}</span>
          <span class="relative h-[26px] w-11 rounded-full" :class="usedOnly ? 'bg-[#0011ff]' : 'bg-[#333]'">
            <span class="absolute top-[3px] size-5 rounded-full bg-[#fafafa]" :class="usedOnly ? 'left-[21px]' : 'left-[3px]'" />
          </span>
        </button>
        <div>
          <p class="px-1 text-[13px] font-semibold text-[#a3a3a3]">Sort by</p>
          <div class="mt-2 flex h-10 gap-0.5 rounded-xl bg-[#111] p-[3px]">
            <button
              v-for="item in sorts"
              :key="item.id"
              type="button"
              class="flex-1 rounded-[9px] text-sm font-medium"
              :class="sort === item.id ? 'bg-[#2e2e2e] text-[#fafafa]' : 'text-[#a3a3a3]'"
              @click="emit('update:sort', item.id)"
            >
              {{ item.label }}
            </button>
          </div>
        </div>
        <div class="flex gap-2">
          <UButton type="button" color="neutral" variant="solid" class="h-12 flex-1 justify-center rounded-xl bg-[#262626]" @click="emit('clear')">
            Remove all filters
          </UButton>
          <UButton type="button" color="neutral" variant="solid" class="h-12 flex-1 justify-center rounded-xl bg-[#fafafa] font-semibold text-[#0a0a0a]" @click="open = false">
            Show {{ resultCount }}
          </UButton>
        </div>
      </div>
    </template>
  </UDrawer>
</template>
