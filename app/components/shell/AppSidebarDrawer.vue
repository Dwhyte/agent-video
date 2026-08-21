<script setup lang="ts">
import { storeToRefs } from "pinia";
import { useDisplay } from "vuetify";
import AppUserMenu from "~/components/shell/AppUserMenu.vue";
import { appSideNavGroups } from "~/constants/appNav";
import { useActivityPanelStore } from "~/stores/activityPanel";

const DRAWER_WIDTH = 227;
const SIDEBAR_RAIL = true;
const EXPAND_ON_HOVER = true;
const RAIL_WIDTH = 52;

const drawerOpen = defineModel<boolean>({ default: false });

const route = useRoute();
const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);
const activityPanel = useActivityPanelStore();
const { isOpen: activityPanelOpen } = storeToRefs(activityPanel);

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

const navGroups = computed<ResolvedNavGroup[]>(() => {
  const current = route.path.replace(/\/+$/, "") || "/";

  const isActive = (to: string): boolean => {
    const target = to.replace(/\/+$/, "") || "/";

    return current === target || current.startsWith(`${target}/`);
  };

  return appSideNavGroups.map((group, groupIndex) => ({
    key: group.label ?? `group-${groupIndex}`,
    label: group.label,
    items: group.items.map((item) => {
      const children = (item.children ?? []).map((child) => ({
        key: child.key,
        label: child.label,
        link: child.to,
        active: isActive(child.to),
        disabled: child.disabled === true,
        badge: child.badge ?? null,
      }));

      const childActive = children.some((child) => child.active);

      return {
        key: item.key,
        label: item.label,
        icon: item.icon,
        link: item.to,
        active: childActive || isActive(item.to),
        disabled: item.disabled === true,
        badge: item.badge ?? null,
        children,
      };
    }),
  }));
});

watch(
  isDesktop,
  (desktop) => {
    drawerOpen.value = desktop;
  },
  { immediate: true },
);

watch(
  () => route.path,
  () => {
    if (!isDesktop.value) {
      drawerOpen.value = false;
    }
  },
);

function navItemClass(active: boolean, disabled: boolean, extra = ""): string {
  const classes = [
    "side-nav-item",
    "rounded-lg",
    "[--v-activated-opacity:0]",
    extra,
  ].filter(Boolean);

  if (!active && !disabled) {
    classes.push("side-nav-item--inactive");
  }

  return classes.join(" ");
}
</script>

<template>
  <v-navigation-drawer
    v-model="drawerOpen"
    order="0"
    class="surface-chrome-sidebar"
    :width="DRAWER_WIDTH"
    :temporary="!isDesktop"
    :rail="SIDEBAR_RAIL"
    :rail-width="RAIL_WIDTH"
    :expand-on-hover="EXPAND_ON_HOVER"
  >
    <v-list
      density="comfortable"
      nav
      :lines="false"
      color="on-surface"
      class="app-sidebar-nav"
      variant="text"
    >
      <template v-for="group in navGroups" :key="group.key">
        <template v-for="item in group.items" :key="item.key">
          <v-list-group v-if="item.children.length > 0" :value="item.key">
            <template #activator="{ props: activatorProps }">
              <v-list-item
                v-bind="activatorProps"
                variant="text"
                :active="false"
                :class="navItemClass(item.active, item.disabled)"
              >
                <v-list-item-title class="flex items-center gap-2">
                  <v-icon
                    v-if="item.icon"
                    class="opacity-100"
                    :class="item.active ? 'text-primary' : 'text-inherit'"
                    size="20"
                  >
                    {{ item.icon }}
                  </v-icon>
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
            :class="navItemClass(item.active, item.disabled)"
          >
            <v-list-item-title class="flex items-center gap-4">
              <v-icon
                v-if="item.icon"
                class="opacity-100"
                :class="item.active ? 'text-primary' : 'text-inherit'"
                size="20"
              >
                {{ item.icon }}
              </v-icon>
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
      <v-divider />
      <div class="flex flex-col gap-1 pb-2">
        <v-tooltip location="end" content-class="app-ui-tooltip" :open-delay="350">
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              icon
              :variant="activityPanelOpen ? 'tonal' : 'text'"
              :color="activityPanelOpen ? 'primary' : undefined"
              density="comfortable"
              rounded="lg"
              :class="activityPanelOpen ? '' : 'text-on-surface/55'"
              aria-label="AI Chat"
              @click="activityPanel.toggle()"
            >
              <v-icon
                icon="lucide:message-circle"
                size="16"
                :color="activityPanelOpen ? 'primary' : undefined"
              />
            </v-btn>
          </template>
          AI Chat
        </v-tooltip>
        <AppUserMenu />
      </div>
    </template>
  </v-navigation-drawer>
</template>
