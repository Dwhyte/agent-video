<script setup lang="ts">
import AuthMagicLinkForm from "~/components/auth/AuthMagicLinkForm.vue";

const props = withDefaults(
  defineProps<{
    mode?: "login" | "signup";
  }>(),
  {
    mode: "login",
  },
);

const title = computed(() => (props.mode === "signup" ? "Sign up" : "Sign in"));
</script>

<template>
  <div class="mx-auto w-full max-w-[400px] px-6 py-10 md:px-0 md:py-16">
    <h1 class="text-[2rem] font-semibold leading-tight tracking-tight text-[var(--ui-text-highlighted)]">
      {{ title }}
    </h1>

    <div class="mt-8">
      <AuthMagicLinkForm :mode="mode" />
    </div>

    <p class="mt-8 text-center text-[15px] text-[var(--ui-text-muted)]">
      New here? Enter your email — we'll create your account when you sign in.
    </p>
  </div>
</template>
