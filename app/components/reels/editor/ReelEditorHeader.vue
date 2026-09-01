<script setup lang="ts">
import { APP_OPEN_NAV_KEY } from "~/constants/appShell";
import { useAppHeaderContext } from "~/composables/useAppHeaderContext";

const openNav = inject(APP_OPEN_NAV_KEY, () => {});

const { breadcrumbs, subtitle } = useAppHeaderContext();
</script>

<template>
  <header
    class="surface-chrome-header app-reel-editor-header border-border shrink-0 border-b bg-white"
  >
    <div class="flex h-[3.25rem] w-full items-center gap-2 px-4">
      <v-btn
        icon
        variant="text"
        rounded="lg"
        density="comfortable"
        class="shrink-0 bg-foreground/5"
        aria-label="Open menu"
        @click="openNav()"
      >
        <v-icon icon="lucide:menu" size="22" />
      </v-btn>

      <nav
        v-if="breadcrumbs?.length"
        aria-label="Breadcrumb"
        class="flex min-w-0 max-w-[55%] items-center gap-1.5 overflow-hidden text-[13px]"
      >
        <template
          v-for="(crumb, index) in breadcrumbs"
          :key="`${crumb.label}-${index}`"
        >
          <span
            v-if="index > 0"
            class="text-muted-foreground/60 shrink-0"
            aria-hidden="true"
          >
            /
          </span>

          <NuxtLink
            v-if="crumb.to && index < breadcrumbs.length - 1"
            :to="crumb.to"
            class="text-muted-foreground shrink-0 truncate font-medium no-underline transition-colors hover:text-foreground"
          >
            {{ crumb.label }}
          </NuxtLink>

          <span
            v-else
            class="text-foreground flex min-w-0 items-center gap-1.5 truncate font-medium"
          >
            <span class="truncate text-sm font-medium tracking-wide">
              {{ crumb.label }}
            </span>
            <v-chip
              v-if="index === breadcrumbs.length - 1 && subtitle"
              variant="tonal"
              size="x-small"
              label
              :ripple="false"
              class="bg-muted text-muted-foreground shrink-0 font-medium"
            >
              {{ subtitle }}
            </v-chip>
          </span>
        </template>
      </nav>

      <div class="ml-3 flex min-w-0 flex-1 items-center justify-end gap-1.5">
        <slot name="actions" />
      </div>
    </div>
  </header>
</template>
