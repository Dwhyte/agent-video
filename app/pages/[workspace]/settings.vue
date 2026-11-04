<script setup lang="ts">
import { useLogout } from "~/features/auth/mutations";
import { useMe } from "~/features/auth/queries";

definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

const { data: user } = useMe();
const { mutateAsync: logout, isPending: isLoggingOut } = useLogout();

async function handleLogout(): Promise<void> {
  await logout();
}
</script>

<template>
  <div class="mx-auto w-full max-w-lg px-6 py-10">
    <h1 class="text-2xl font-semibold text-[var(--ui-text-highlighted)]">
      Settings
    </h1>
    <p class="mt-2 text-[var(--ui-text-muted)]">
      Your account details
    </p>

    <UCard class="mt-6">
      <div class="space-y-4">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wide text-[var(--ui-text-muted)]">
            Name
          </p>
          <p class="mt-1 text-[15px] font-medium text-[var(--ui-text-highlighted)]">
            {{ user?.name ?? "—" }}
          </p>
        </div>
        <div>
          <p class="text-xs font-semibold uppercase tracking-wide text-[var(--ui-text-muted)]">
            Email
          </p>
          <p class="mt-1 text-[15px] font-medium text-[var(--ui-text-highlighted)]">
            {{ user?.email ?? "—" }}
          </p>
        </div>
      </div>
    </UCard>

    <UButton
      class="mt-6"
      color="error"
      variant="soft"
      :loading="isLoggingOut"
      @click="handleLogout"
    >
      Sign out
    </UButton>
  </div>
</template>
