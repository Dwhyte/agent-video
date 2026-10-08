<script setup lang="ts">
definePageMeta({
  layout: "auth",
  middleware: ["auth"],
});

const route = useRoute();
const requestId = ref("");
const redirectHost = ref("");
const errorMessage = ref("");

function queryValue(key: string): string | undefined {
  const value = route.query[key];

  return typeof value === "string" ? value : undefined;
}

onMounted(async () => {
  const result = await useNuxtApp().$trpc.mcp.stashOauth.mutate({
    redirect_uri: queryValue("redirect_uri"),
    state: queryValue("state"),
    client_id: queryValue("client_id"),
    response_type: queryValue("response_type"),
    code_challenge: queryValue("code_challenge"),
    code_challenge_method: queryValue("code_challenge_method"),
    scope: queryValue("scope"),
  });

  if ("error" in result) {
    if (result.redirectTo) {
      window.location.assign(result.redirectTo);

      return;
    }

    errorMessage.value = "The redirect URI is invalid.";

    return;
  }

  requestId.value = result.requestId;
  redirectHost.value = result.redirectHost;
});

async function approve(): Promise<void> {
  const result = await useNuxtApp().$trpc.mcp.approveOauth.mutate({ requestId: requestId.value });
  window.location.assign(result.redirectTo);
}

async function deny(): Promise<void> {
  const result = await useNuxtApp().$trpc.mcp.denyOauth.mutate({ requestId: requestId.value });
  window.location.assign(result.redirectTo);
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-10">
    <h1 class="text-xl font-semibold">
      Connect Evie
    </h1>
    <p v-if="errorMessage" class="text-sm">
      {{ errorMessage }}
    </p>
    <template v-else-if="requestId">
      <p class="text-sm text-[var(--ui-text-muted)]">
        {{ redirectHost }} is asking to use your reels.
      </p>
      <div class="flex gap-2">
        <UButton type="button" @click="approve">
          Allow
        </UButton>
        <UButton type="button" variant="ghost" @click="deny">
          Deny
        </UButton>
      </div>
    </template>
  </div>
</template>
