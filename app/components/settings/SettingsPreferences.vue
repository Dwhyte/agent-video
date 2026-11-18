<script setup lang="ts">
type ThemeChoice = "light" | "system" | "dark";

const colorMode = useColorMode();

const themes = [
  { value: "light", label: "Light", description: "Always light" },
  { value: "system", label: "System", description: "Match this device" },
  { value: "dark", label: "Dark", description: "Always dark" },
] satisfies { value: ThemeChoice; label: string; description: string }[];

const theme = computed<ThemeChoice>({
  get: () => (["light", "dark"].includes(colorMode.preference) ? (colorMode.preference as ThemeChoice) : "system"),
  set: (value) => {
    colorMode.preference = value;
  },
});

// Each preview is drawn in fixed colors so it shows the theme it picks, not the current one.
const previewSides: Record<ThemeChoice, ("light" | "dark")[]> = {
  light: ["light"],
  dark: ["dark"],
  system: ["light", "dark"],
};
</script>

<template>
  <div class="min-h-0 flex-1 overflow-y-auto px-4 pt-5 pb-28 md:px-8 md:pt-7 md:pb-10">
    <div class="flex max-w-[640px] flex-col gap-7 md:gap-8">
      <section class="flex flex-col gap-3">
        <div>
          <h2 class="font-semibold">Theme</h2>
          <p class="text-[13px] text-pretty text-fg-3 md:text-xs">Saved on this device.</p>
        </div>

        <ClientOnly>
          <URadioGroup
            v-model="theme"
            :items="themes"
            variant="card"
            orientation="horizontal"
            indicator="hidden"
            legend="Theme"
            :ui="{
              legend: 'sr-only',
              fieldset: 'grid grid-cols-3 gap-2.5 md:gap-3',
              item: 'cursor-pointer rounded-chrome-menu border-0 p-2 shadow-[inset_0_0_0_1px_var(--av-line)] transition-shadow hover:bg-raised has-data-[state=checked]:shadow-[inset_0_0_0_1.5px_#0011ff] has-focus-visible:ring-2 has-focus-visible:ring-[#0011ff]/40',
              wrapper: 'w-full items-stretch gap-2 text-start',
              label: 'w-full',
              description: 'hidden',
            }"
          >
            <template #label="{ item }">
              <span class="flex w-full flex-col gap-2">
                <span class="flex aspect-[16/10] w-full overflow-hidden rounded-chrome shadow-[inset_0_0_0_1px_var(--av-line)]">
                  <span
                    v-for="side in previewSides[item.value as ThemeChoice]"
                    :key="side"
                    class="flex min-w-0 flex-1 flex-col gap-1 p-2"
                    :class="side === 'light' ? 'bg-[#fafafa]' : 'bg-[#111111]'"
                  >
                    <span class="h-1.5 w-3/5 rounded-full" :class="side === 'light' ? 'bg-[#d4d4d4]' : 'bg-[#333333]'" />
                    <span class="h-1.5 w-2/5 rounded-full" :class="side === 'light' ? 'bg-[#e6e6e6]' : 'bg-[#262626]'" />
                    <span class="mt-auto h-2.5 w-1/3 rounded-[3px] bg-[#0011ff]" />
                  </span>
                </span>
                <span class="flex items-center justify-between gap-1.5 px-0.5">
                  <span class="flex min-w-0 flex-col leading-snug">
                    <span class="truncate text-[13px] font-semibold text-fg">{{ item.label }}</span>
                    <span class="hidden truncate text-xs font-normal text-fg-4 sm:block">{{ item.description }}</span>
                  </span>
                  <UIcon
                    v-if="theme === item.value"
                    name="i-lucide-circle-check"
                    class="size-4 shrink-0 text-link"
                  />
                </span>
              </span>
            </template>
          </URadioGroup>
          <template #fallback>
            <div class="grid h-[140px] grid-cols-3 gap-2.5 md:gap-3" aria-hidden="true">
              <span v-for="item in themes" :key="item.value" class="rounded-chrome-menu bg-raised" />
            </div>
          </template>
        </ClientOnly>
      </section>
    </div>
  </div>
</template>
