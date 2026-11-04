<script setup lang="ts">
definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

const route = useRoute();
const takeId = computed(() => String(route.params.id ?? ""));

const { data, error, pending } = await useAsyncData(
  () => `take-${takeId.value}`,
  () => useNuxtApp().$trpc.studio.getTake.query({ takeId: takeId.value }),
);

async function download(): Promise<void> {
  const result = await useNuxtApp().$trpc.studio.getOriginalUrl.query({ takeId: takeId.value });

  if (result.url) {
    window.open(result.url, "_blank", "noopener");
  }
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 px-4 py-8">
    <p v-if="pending" class="text-sm text-[var(--ui-text-muted)]">
      Loading take
    </p>
    <p v-else-if="error" class="text-sm text-[var(--ui-text-muted)]">
      Take was not found.
    </p>
    <template v-else-if="data">
      <h1 class="text-xl font-semibold text-[var(--ui-text-highlighted)]">
        {{ data.filename }}
      </h1>
      <p class="text-sm text-[var(--ui-text-muted)]">
        {{ data.proxyStatus }}
      </p>
      <UButton type="button" @click="download">
        Download
      </UButton>
    </template>
  </div>
</template>
