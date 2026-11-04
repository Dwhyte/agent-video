<script setup lang="ts">
definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

type Kind = "grok_bot" | "grok" | "claude" | "chatgpt";

const kindOptions: Array<{ value: Kind; label: string }> = [
  { value: "grok_bot", label: "Grok Bot" },
  { value: "grok", label: "Grok" },
  { value: "claude", label: "Claude" },
  { value: "chatgpt", label: "Codex" },
];

const creating = ref(false);
const name = ref("");
const kind = ref<Kind>("grok_bot");
const busy = ref(false);
const errorMessage = ref("");
const issued = ref<{ instructions: string; reconnecting: boolean } | null>(null);

const { data: tokens, refresh } = await useAsyncData("mcp-tokens", () =>
  useNuxtApp().$trpc.mcp.listTokens.query(),
);

function kindLabel(value: Kind): string {
  return kindOptions.find((option) => option.value === value)?.label ?? value;
}

function formatWhen(value: string | Date | null): string {
  if (!value) {
    return "Not used yet";
  }

  return new Date(value).toLocaleString();
}

async function save(replaces?: string): Promise<void> {
  busy.value = true;
  errorMessage.value = "";

  try {
    const result = await useNuxtApp().$trpc.mcp.createToken.mutate({
      name: name.value.trim(),
      kind: kind.value,
      replaces,
    });

    issued.value = { instructions: result.instructions, reconnecting: result.reconnecting };
    creating.value = false;
    name.value = "";
    await refresh();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not save the connection.";
  } finally {
    busy.value = false;
  }
}

async function revoke(id: string): Promise<void> {
  await useNuxtApp().$trpc.mcp.revokeToken.mutate({ id });
  await refresh();
}

function reconnect(token: { id: string; name: string; kind: Kind }): void {
  name.value = token.name;
  kind.value = token.kind;
  void save(token.id);
}

async function copyInstructions(): Promise<void> {
  if (issued.value) {
    await navigator.clipboard.writeText(issued.value.instructions);
  }
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
    <div class="flex items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold text-[var(--ui-text-highlighted)]">
        Connections
      </h1>
      <UButton type="button" @click="creating = true">
        New connection
      </UButton>
    </div>

    <p v-if="!tokens?.length" class="text-sm text-[var(--ui-text-muted)]">
      No connections yet.
    </p>

    <ul v-else class="divide-y divide-[var(--ui-border)]">
      <li
        v-for="token in tokens"
        :key="token.id"
        class="flex flex-wrap items-center justify-between gap-3 py-3"
      >
        <div>
          <p class="font-medium text-[var(--ui-text-highlighted)]">
            {{ token.name }}
          </p>
          <p class="text-sm text-[var(--ui-text-muted)]">
            {{ kindLabel(token.kind) }} · {{ formatWhen(token.createdAt) }} · {{ formatWhen(token.lastUsedAt) }}
          </p>
        </div>
        <div class="flex gap-2">
          <UButton type="button" variant="outline" @click="reconnect(token)">
            Reconnect
          </UButton>
          <UButton type="button" color="error" variant="ghost" @click="revoke(token.id)">
            Revoke
          </UButton>
        </div>
      </li>
    </ul>

    <section v-if="issued" class="rounded-xl bg-[var(--ui-bg-muted)] p-4">
      <p class="text-sm font-medium text-[var(--ui-text-highlighted)]">
        {{ issued.reconnecting ? "Replace the existing connector" : "Connection instructions" }}
      </p>
      <pre class="mt-3 overflow-x-auto whitespace-pre-wrap text-sm text-[var(--ui-text)]">{{ issued.instructions }}</pre>
      <UButton class="mt-3" type="button" variant="outline" @click="copyInstructions">
        Copy
      </UButton>
    </section>

    <form
      v-if="creating"
      class="flex flex-col gap-3 rounded-xl border border-[var(--ui-border)] p-4"
      @submit.prevent="save()"
    >
      <label class="text-sm text-[var(--ui-text-muted)]" for="connection-name">Name</label>
      <UInput id="connection-name" v-model="name" required />
      <label class="text-sm text-[var(--ui-text-muted)]" for="connection-kind">Type</label>
      <select
        id="connection-kind"
        v-model="kind"
        class="h-10 rounded-lg bg-[var(--ui-bg)] px-3 text-[var(--ui-text)]"
      >
        <option v-for="option in kindOptions" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
      <p v-if="errorMessage" class="text-sm text-red-600">
        {{ errorMessage }}
      </p>
      <div class="flex justify-end gap-2">
        <UButton type="button" variant="ghost" @click="creating = false">
          Cancel
        </UButton>
        <UButton type="submit" :disabled="busy">
          Save
        </UButton>
      </div>
    </form>
  </div>
</template>
