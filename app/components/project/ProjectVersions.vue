<script setup lang="ts">
import type { ProjectVersionView } from "~/features/review/projectPage";

defineProps<{
  versions: ProjectVersionView[];
  reviewTo: (id: string) => string;
}>();
</script>

<template>
  <div class="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-8 md:py-7">
    <p v-if="versions.length === 0" class="text-sm text-[#a3a3a3]">No versions yet.</p>
    <div v-else class="hidden items-start gap-4 md:flex">
      <NuxtLink
        v-for="version in versions"
        :key="version.id"
        :to="reviewTo(version.id)"
        class="flex w-[200px] flex-col gap-2 no-underline"
      >
        <span
          class="relative aspect-[9/16] overflow-hidden rounded-[10px] bg-[#141414]"
          :class="version.isLatest ? 'shadow-[0_0_0_2px_#6a78ff]' : undefined"
        >
          <img v-if="version.coverUrl" :src="version.coverUrl" alt="" class="absolute inset-0 size-full object-cover" />
          <UIcon v-if="version.isOriginal" name="i-lucide-lock" class="absolute top-2 right-2 size-3" />
        </span>
        <span class="flex flex-col leading-snug">
          <span class="font-semibold text-[#fafafa]">{{ version.isLatest ? `${version.label} · Latest` : version.label }}</span>
          <span class="text-xs text-[#737373]">{{ version.sub }}</span>
          <span v-if="version.note" class="text-xs text-[#a3a3a3]">{{ version.note }}</span>
        </span>
      </NuxtLink>
    </div>
    <div class="flex flex-col md:hidden">
      <NuxtLink
        v-for="version in versions"
        :key="version.id"
        :to="reviewTo(version.id)"
        class="flex items-center gap-3.5 border-b border-[#161616] py-2.5 no-underline"
      >
        <span
          class="relative aspect-[9/16] w-[54px] shrink-0 overflow-hidden rounded-lg bg-[#141414]"
          :class="version.isLatest ? 'shadow-[0_0_0_2px_#fafafa]' : undefined"
        >
          <img v-if="version.coverUrl" :src="version.coverUrl" alt="" class="absolute inset-0 size-full object-cover" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col leading-snug">
          <span class="font-semibold text-[#fafafa]">{{ version.isLatest ? `${version.label} · Latest` : version.label }}</span>
          <span class="text-[13px] text-[#737373]">{{ version.sub }}</span>
          <span v-if="version.note" class="text-[13px] text-[#a3a3a3]">{{ version.note }}</span>
        </span>
        <UIcon :name="version.isOriginal ? 'i-lucide-lock' : 'i-lucide-chevron-right'" class="size-4 text-[#525252]" />
      </NuxtLink>
    </div>
  </div>
</template>
