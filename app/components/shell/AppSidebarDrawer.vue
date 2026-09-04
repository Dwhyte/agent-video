<script setup lang="ts">
import { useDisplay } from "vuetify";
import IconifyIcon from "~/components/IconifyIcon.vue";
import AppUserMenu from "~/components/shell/AppUserMenu.vue";
import {
  appSideNavFooterItems,
  appSideNavGroups,
  isAppNavPathActive,
  type AppSideNavItem,
} from "~/constants/appNav";

const DRAWER_WIDTH = 227;
const EXPAND_ON_HOVER = true;
const RAIL_WIDTH = 60;

const drawerOpen = defineModel<boolean>({ default: false });

const route = useRoute();
const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);

interface ResolvedNavChild {
  key: string;
  label: string;
  link: string;
  active: boolean;
  disabled: boolean;
  badge: string | null;
}

interface ResolvedNavItem {
  key: string;
  label: string;
  icon?: string;
  link: string;
  active: boolean;
  disabled: boolean;
  badge: string | null;
  children: ResolvedNavChild[];
}

interface ResolvedNavGroup {
  key: string;
  label?: string;
  items: ResolvedNavItem[];
}

function resolveItem(
  item: AppSideNavItem,
  currentPath: string,
): ResolvedNavItem {
  const children = (item.children ?? []).map((child) => ({
    key: child.key,
    label: child.label,
    link: child.to,
    active: isAppNavPathActive(currentPath, child.to, child.match),
    disabled: child.disabled === true,
    badge: child.badge ?? null,
  }));

  const childActive = children.some((child) => child.active);

  return {
    key: item.key,
    label: item.label,
    icon: item.icon,
    link: item.to,
    active: childActive || isAppNavPathActive(currentPath, item.to, item.match),
    disabled: item.disabled === true,
    badge: item.badge ?? null,
    children,
  };
}

const navGroups = computed<ResolvedNavGroup[]>(() => {
  const currentPath = route.path;

  return appSideNavGroups.map((group, groupIndex) => ({
    key: group.label ?? `group-${groupIndex}`,
    label: group.label,
    items: group.items.map((item) => resolveItem(item, currentPath)),
  }));
});

const footerItems = computed(() =>
  appSideNavFooterItems.map((item) => resolveItem(item, route.path)),
);

const overlay = computed(() => route.meta.appSidebarOverlay === true);
// const rail = computed(
//   () => isDesktop.value && route.meta.appSidebarRail === true,
// );

const rail = true;

function syncDrawerOpenState(): void {
  if (!isDesktop.value || overlay.value) {
    drawerOpen.value = false;
    return;
  }

  drawerOpen.value = true;
}

watch([isDesktop, overlay, rail], syncDrawerOpenState, { immediate: true });

watch(
  () => route.path,
  () => {
    if (!isDesktop.value || overlay.value) {
      drawerOpen.value = false;
      return;
    }

    drawerOpen.value = true;
  },
);

function navItemClass(active: boolean, disabled: boolean, extra = ""): string {
  const classes = [
    "side-nav-item",
    "rounded-lg",
    "[--v-activated-opacity:0]",
    extra,
  ].filter(Boolean);

  if (active) {
    classes.push("side-nav-item--active");
  } else if (!disabled) {
    classes.push("side-nav-item--inactive");
  }

  return classes.join(" ");
}
</script>

<template>
  <v-navigation-drawer
    v-model="drawerOpen"
    order="1"
    class="surface-chrome-sidebar"
    :width="DRAWER_WIDTH"
    :temporary="!isDesktop || overlay"
    :disable-resize-watcher="overlay"
    :rail="rail"
    :rail-width="RAIL_WIDTH"
    :expand-on-hover="EXPAND_ON_HOVER"
  >
    <template #prepend>
      <div class="flex flex-col gap-1 pb-2">
        <AppUserMenu :compact="rail" />

        <div v-if="!rail" class="px-3">
          <v-text-field placeholder="Search" variant="outlined">
            <template #prepend-inner>
              <v-icon size="20"> lucide:search </v-icon>
            </template>
          </v-text-field>
        </div>
      </div>
    </template>
    <v-list
      density="comfortable"
      nav
      :lines="false"
      color="on-surface"
      class="app-sidebar-nav"
      variant="text"
    >
      <template v-for="group in navGroups" :key="group.key">
        <div
          v-if="group.label && !rail"
          class="app-section-heading px-3 pb-1 pt-2"
        >
          {{ group.label }}
        </div>

        <template v-for="item in group.items" :key="item.key">
          <v-list-group v-if="item.children.length > 0" :value="item.key">
            <template #activator="{ props: activatorProps }">
              <v-list-item
                v-bind="activatorProps"
                variant="text"
                :active="false"
                :data-nav-key="item.key"
                :class="navItemClass(item.active, item.disabled)"
              >
                <v-list-item-title class="flex items-center gap-2 font-bold">
                  <IconifyIcon
                    v-if="item.icon"
                    :name="item.icon"
                    class="side-nav-item-icon size-[22px] shrink-0"
                  />
                  {{ item.label }}
                  <span v-if="item.badge" class="ms-1 text-on-surface/40">
                    {{ item.badge }}
                  </span>
                </v-list-item-title>
              </v-list-item>
            </template>

            <v-list-item
              v-for="child in item.children"
              :key="child.key"
              link
              variant="text"
              :to="child.disabled ? undefined : child.link"
              :active="false"
              :disabled="child.disabled"
              :class="navItemClass(child.active, child.disabled, 'ml-5')"
            >
              <v-list-item-title class="flex items-center gap-2">
                {{ child.label }}
                <span v-if="child.badge" class="ms-1 text-on-surface/40">{{
                  child.badge
                }}</span>
              </v-list-item-title>
            </v-list-item>
          </v-list-group>

          <v-list-item
            v-else
            link
            :to="item.disabled ? undefined : item.link"
            variant="text"
            :active="false"
            :disabled="item.disabled"
            :data-nav-key="item.key"
            :class="navItemClass(item.active, item.disabled)"
          >
            <v-list-item-title class="flex items-center gap-4">
              <IconifyIcon
                v-if="item.icon"
                :name="item.icon"
                class="side-nav-item-icon size-[22px] shrink-0"
              />
              {{ item.label }}
              <span v-if="item.badge" class="ms-1 text-on-surface/40">
                {{ item.badge }}
              </span>
            </v-list-item-title>
          </v-list-item>
        </template>
      </template>
    </v-list>

    <template #append>
      <v-list
        density="comfortable"
        nav
        :lines="false"
        color="on-surface"
        class="app-sidebar-nav"
        variant="text"
      >
        <v-list-item
          v-for="item in footerItems"
          :key="item.key"
          link
          :to="item.disabled ? undefined : item.link"
          variant="text"
          :active="false"
          :disabled="item.disabled"
          :data-nav-key="item.key"
          :class="navItemClass(item.active, item.disabled)"
        >
          <v-list-item-title class="flex items-center gap-4">
            <IconifyIcon
              v-if="item.icon"
              :name="item.icon"
              class="side-nav-item-icon size-[22px] shrink-0"
            />
            {{ item.label }}
          </v-list-item-title>
        </v-list-item>
      </v-list>
    </template>
  </v-navigation-drawer>
</template>
