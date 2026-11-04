<script setup lang="ts">
const { needsYouOpen } = useAppChrome();

const sections = ["Needs you", "Working", "Connected"] as const;
</script>

<template>
  <USlideover
    v-model:open="needsYouOpen"
    title="Needs you"
    description="What is waiting on you."
    side="right"
  >
    <template #body>
      <div class="flex flex-col gap-6">
        <section v-for="section in sections" :key="section">
          <h2 class="text-[13px] font-medium text-default">
            {{ section }}
          </h2>
        </section>
      </div>
    </template>
  </USlideover>
</template>
