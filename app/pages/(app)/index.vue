<script setup lang="ts">
import { useFirstName } from "~/composables/useFirstName";
import { useGreeting } from "~/composables/useGreeting";
import { useMe } from "~/features/auth/queries";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
  appHeaderMode: "hub",
});

const { data: user } = useMe();
const firstName = useFirstName(user);
const { greeting, greetingIcon, greetingColor } = useGreeting();
</script>

<template>
  <div class="max-w-7xl px-6 pt-14 md:px-8 md:pt-28">
    <h1
      class="flex items-center gap-3 text-2xl font-bold tracking-tight text-foreground"
    >
      <v-icon :icon="greetingIcon" :class="greetingColor" size="36" />
      <span>{{ greeting }}, {{ firstName }}</span>
    </h1>
  </div>
</template>
