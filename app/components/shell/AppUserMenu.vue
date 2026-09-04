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

const initials = computed(() => {
  const first = displayName.value.trim().charAt(0);

  return first !== "" ? first.toUpperCase() : "A";
});

const avatarFailed = ref(false);

watch(
  () => user.value?.avatarUrl,
  () => {
    avatarFailed.value = false;
  },
);

const showAvatarImage = computed(
  () => Boolean(user.value?.avatarUrl) && !avatarFailed.value,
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
    location="bottom start"
    offset="6"
    attach="#app"
  >
    <template #activator="{ props: activatorProps }">
      <v-list
        density="comfortable"
        nav
        :lines="false"
        color="on-surface"
        class="app-sidebar-nav"
        variant="text"
      >
        <v-list-item
          v-bind="activatorProps"
          variant="text"
          :active="false"
          class="side-nav-item side-nav-item--inactive rounded-lg [--v-activated-opacity:0]"
          :aria-label="`Open user menu for ${displayName}`"
          :aria-expanded="userMenuOpen"
          aria-haspopup="menu"
          data-user-menu-trigger
        >
          <v-list-item-title class="flex items-center gap-4">
            <v-avatar
              size="26"
              rounded="lg"
              class="bg-muted text-foreground shrink-0"
            >
              <v-img
                v-if="showAvatarImage"
                :src="user?.avatarUrl ?? undefined"
                :alt="displayName"
                referrerpolicy="no-referrer"
                @error="avatarFailed = true"
              />
              <span v-else class="text-xs font-bold">{{ initials }}</span>
            </v-avatar>
            <template v-if="!compact">
              {{ displayName }}
              <v-icon
                icon="lucide:chevron-down"
                size="16"
                class="text-on-surface/40 ms-auto"
              />
            </template>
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
