<script setup lang="ts">
import IconifyIcon from "~/components/IconifyIcon.vue";
import AppFloatingSurface from "~/components/ui/AppFloatingSurface.vue";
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
  <AppFloatingSurface
    v-model="userMenuOpen"
    location="bottom start"
    :offset="6"
  >
    <template #trigger="{ props: activatorProps }">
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

    <template #content>
      <div class="app-floating-menu min-w-[220px] overflow-hidden p-0">
        <div class="flex flex-col gap-1 px-2 py-1.5">
          <span class="text-[13px] font-medium text-on-surface">{{
            user?.name
          }}</span>
          <span class="text-xs font-medium tracking-wide text-on-surface">{{
            user?.email
          }}</span>
        </div>

        <div class="h-px bg-border" role="separator" />

        <button
          v-for="item in upcomingItems"
          :key="item.title"
          type="button"
          disabled
          class="app-floating-menu-item mx-1 justify-between gap-2 opacity-50"
        >
          <span class="flex items-center gap-2">
            <IconifyIcon :name="item.icon" class="size-4" />
            {{ item.title }}
          </span>
          <span class="text-xs font-medium tracking-wide text-on-surface/55">
            {{ item.badge ?? "SOON" }}
          </span>
        </button>

        <div class="h-px bg-border" role="separator" />

        <button
          type="button"
          class="app-floating-menu-item mx-1 my-1.5 gap-2"
          :disabled="isLoggingOut"
          @click="handleLogout"
        >
          <IconifyIcon name="streamline-flex:logout-1" class="size-4 shrink-0" />
          Log out
        </button>
      </div>
    </template>
  </AppFloatingSurface>
</template>

<style scoped>
:deep(.v-list-item) {
  border-radius: 8px;
}
</style>
