<script setup lang="ts">
import { showBackFromRoute, showBarTitleFromRoute } from "~/composables/useAppHeader";
import { useAppHeaderContext } from "~/composables/useAppHeaderContext";
import { useCreateSheet } from "~/composables/useCreateSheet";
import { useSignatureBook } from "~/composables/useSignatureBook";
import { appSideNavItems, isAppNavPathActive } from "~/constants/appNav";
import type { AppHeaderLayout } from "~/types/app-shell";

const emit = defineEmits<{
  openNav: [];
}>();

const route = useRoute();
const router = useRouter();
const config = useRuntimeConfig();
const { openBook } = useSignatureBook();
const { openUploadDialog } = useCreateSheet();
const { title, subtitle, breadcrumbs, backDisabled, hasPageActions } =
  useAppHeaderContext();

const appName = computed(() => config.public.appName as string);

const navTitle = computed(() => {
  if (route.path === "/settings" || route.path.startsWith("/settings/")) {
    return "Settings";
  }

  const match = appSideNavItems.find((item) =>
    isAppNavPathActive(route.path, item.to),
  );

  return match?.label ?? appName.value;
});

const headerLayout = computed((): AppHeaderLayout => {
  return route.meta.appHeaderLayout ?? "title";
});

const showBarTitle = computed(() => showBarTitleFromRoute(route.meta));
const sidebarOverlay = computed(() => route.meta.appSidebarOverlay === true);
const showMenuButton = computed(() => sidebarOverlay.value);
const showBackButton = computed(
  () => !sidebarOverlay.value && showBackFromRoute(route.path, route.meta),
);
const displayTitle = computed(() => title.value ?? navTitle.value);
const displaySubtitle = computed(() => subtitle.value);
const showDefaultActions = computed(
  () => !route.meta.appHeaderHideDefaults && !hasPageActions.value,
);

const showBottomBorder = computed(
  () => route.meta.appHeaderBottomBorder === true,
);
const headerBarClass = computed(() =>
  showBottomBorder.value
    ? "border-b border-border app-desktop-header--bordered"
    : undefined,
);

function handleBack(): void {
  if (backDisabled.value) {
    return;
  }

  const backTo = route.meta.appHeaderBackTo;

  if (backTo) {
    navigateTo(backTo);

    return;
  }

  router.back();
}

function openCreate(): void {
  openUploadDialog();
}

function openMenu(): void {
  emit("openNav");
}
</script>

<template>
  <v-app-bar
    flat
    density="compact"
    order="1"
    color="white"
    class="surface-chrome-header app-desktop-header"
    :class="headerBarClass"
    elevation="0"
  >
    <div
      class="flex h-[3.25rem] w-full items-center gap-2"
      :class="sidebarOverlay ? 'px-4' : 'px-6'"
    >
      <div
        v-if="showMenuButton || showBackButton"
        class="flex shrink-0 items-center gap-2"
      >
        <v-btn
          v-if="showMenuButton"
          icon
          variant="text"
          rounded="lg"
          density="comfortable"
          class="shrink-0 bg-foreground/5"
          aria-label="Open menu"
          @click="openMenu"
        >
          <v-icon icon="lucide:menu" size="22" />
        </v-btn>

        <v-btn
          v-else-if="showBackButton"
          icon
          variant="text"
          rounded="lg"
          density="comfortable"
          class="shrink-0 bg-foreground/5"
          aria-label="Go back"
          :disabled="backDisabled"
          @click="handleBack"
        >
          <v-icon icon="lucide:arrow-left" size="22" />
        </v-btn>
      </div>

      <div
        class="flex min-w-0 items-center overflow-hidden"
        :class="sidebarOverlay ? 'max-w-[55%]' : 'max-w-[40%]'"
      >
        <nav
          v-if="showBarTitle && headerLayout === 'breadcrumbs' && breadcrumbs"
          aria-label="Breadcrumb"
          class="flex min-w-0 items-center gap-1.5 text-[13px]"
        >
          <template
            v-for="(crumb, index) in breadcrumbs"
            :key="`${crumb.label}-${index}`"
          >
            <span
              v-if="index > 0"
              class="shrink-0 text-muted-foreground/60"
              aria-hidden="true"
            >
              /
            </span>

            <NuxtLink
              v-if="crumb.to && index < breadcrumbs.length - 1"
              :to="crumb.to"
              class="shrink-0 truncate font-medium text-muted-foreground no-underline transition-colors hover:text-foreground"
            >
              {{ crumb.label }}
            </NuxtLink>

            <span
              v-else
              class="flex min-w-0 items-center gap-1.5 truncate font-medium text-foreground"
            >
              <v-icon
                v-if="crumb.icon"
                :icon="crumb.icon"
                size="16"
                class="shrink-0"
              />
              <span
                class="truncate font-medium text-foreground text-sm tracking-wide"
              >
                {{ crumb.label }}
              </span>
              <v-chip
                v-if="crumb.count !== undefined"
                variant="tonal"
                size="x-small"
                label
                :ripple="false"
                class="shrink-0 bg-muted font-medium text-muted-foreground"
              >
                {{ crumb.count }}
              </v-chip>
              <v-chip
                v-if="crumb.runningCount"
                variant="tonal"
                size="x-small"
                label
                :ripple="false"
                class="shrink-0 bg-muted font-medium text-muted-foreground"
              >
                <span
                  class="bg-foreground mr-1.5 inline-block size-1.5 animate-pulse rounded-full"
                  aria-hidden="true"
                />
                {{ crumb.runningCount }} running
              </v-chip>
              <v-chip
                v-if="
                  index === breadcrumbs.length - 1 &&
                  displaySubtitle &&
                  headerLayout === 'breadcrumbs'
                "
                variant="tonal"
                size="x-small"
                label
                :ripple="false"
                class="shrink-0 bg-muted font-medium text-muted-foreground"
              >
                {{ displaySubtitle }}
              </v-chip>
            </span>
          </template>
        </nav>

        <nav
          v-else-if="showBarTitle"
          aria-label="Current page"
          class="flex min-w-0 shrink flex-col gap-0.5"
        >
          <span class="truncate text-[13px] font-medium text-foreground">{{
            displayTitle
          }}</span>
          <span
            v-if="displaySubtitle"
            class="truncate text-xs text-muted-foreground"
          >
            {{ displaySubtitle }}
          </span>
        </nav>
      </div>

      <div class="ml-3 flex min-w-0 flex-1 items-center justify-end gap-1.5">
        <div
          id="app-header-actions"
          class="flex min-w-0 w-full items-center justify-end gap-3"
        />

        <template v-if="showDefaultActions">
          <v-btn
            icon
            variant="text"
            rounded="lg"
            density="comfortable"
            class="shrink-0 bg-muted/40"
            aria-label="Open SignatureBook"
            @click="openBook"
          >
            <v-icon size="40" icon="lets-icons:file-dock-duotone" />
          </v-btn>

          <v-btn
            icon
            variant="tonal"
            rounded="lg"
            density="comfortable"
            class="shrink-0 bg-muted/40"
            aria-label="Create"
            color="primary"
            @click="openCreate"
          >
            <v-icon size="18" icon="tabler:plus" />
          </v-btn>
        </template>
      </div>
    </div>
  </v-app-bar>
</template>

<style scoped>
@media (prefers-reduced-motion: reduce) {
  .animate-pulse {
    animation: none;
  }
}
</style>

