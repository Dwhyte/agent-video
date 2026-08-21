<script setup lang="ts">
import { useLogout } from "~/features/auth/mutations";
import { useMe } from "~/features/auth/queries";

withDefaults(
  defineProps<{
    compact?: boolean;
  }>(),
  {
    compact: false,
  },
);

const userMenuOpen = ref(false);

const { data: user } = useMe();
const { mutateAsync: logout, isPending: isLoggingOut } = useLogout();

const displayName = computed(
  () => user.value?.name?.trim() || user.value?.email || "Account",
);

const upcomingItems: { title: string; icon: string; badge?: string }[] = [
  { title: "Profile", icon: "fluent:person-16-regular" },
  { title: "Help", icon: "lucide:life-buoy" },
];

async function handleLogout(): Promise<void> {
  userMenuOpen.value = false;
  await logout();
}
</script>

<template>
  <v-menu
    v-model="userMenuOpen"
    :close-on-content-click="true"
    location="bottom end"
    offset="6"
    attach="#app"
  >
    <template #activator="{ props: activatorProps }">
      <v-btn
        v-if="compact"
        v-bind="activatorProps"
        icon="fluent:person-16-regular"
        variant="text"
        density="comfortable"
        rounded="lg"
        class="text-on-surface/70"
        :aria-label="`Open user menu for ${displayName}`"
      />
      <v-list v-else density="compact" nav :lines="false">
        <v-list-item
          v-bind="activatorProps"
          :aria-label="`Open user menu for ${displayName}`"
        >
          <v-list-item-title class="flex items-center gap-4">
            <v-icon icon="fluent:person-16-regular" size="20" />
            <span>{{ displayName }}</span>
          </v-list-item-title>
        </v-list-item>
      </v-list>
    </template>

    <v-card flat rounded="lg" min-width="220" class="overflow-hidden">
      <v-list
        class="max-h-[320px] overflow-y-auto bg-transparent p-0!"
        density="compact"
        color="primary"
        nav
        :lines="false"
      >
        <div class="flex flex-col gap-1">
          <div class="flex items-center justify-between gap-2 px-2 py-1.5">
            <div class="flex flex-col">
              <span class="text-[13px] font-medium text-on-surface">{{
                user?.name
              }}</span>
              <span class="text-xs font-medium tracking-wide text-on-surface">{{
                user?.email
              }}</span>
            </div>
          </div>
        </div>
        <v-divider />
        <v-list-item
          v-for="item in upcomingItems"
          :key="item.title"
          rounded="lg"
          disabled
        >
          <v-list-item-title class="flex items-center gap-2">
            <v-icon v-if="item.icon">{{ item.icon }}</v-icon>
            {{ item.title }}
          </v-list-item-title>
          <template #append>
            <span
              class="text-xs font-medium tracking-wide text-on-surface/55"
              >{{ item.badge ?? "SOON" }}</span
            >
          </template>
        </v-list-item>
        <v-divider />
        <v-list-item
          rounded="lg"
          class="mx-1 my-1.5"
          :disabled="isLoggingOut"
          @click="handleLogout"
        >
          <v-list-item-title class="flex min-w-0 items-center gap-2">
            <v-icon icon="streamline-flex:logout-1" class="shrink-0" />
            Log out
          </v-list-item-title>
        </v-list-item>
      </v-list>
    </v-card>
  </v-menu>
</template>

<style scoped>
:deep(.v-list-item) {
  border-radius: 8px;
}
</style>
