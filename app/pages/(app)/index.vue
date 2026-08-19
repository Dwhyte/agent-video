<script setup lang="ts">
import { useFirstName } from "~/composables/useFirstName";
import { useGreeting } from "~/composables/useGreeting";
import { useMe } from "~/features/auth/queries";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
  appHeaderMode: "hub",
});

type ReelSummary = Awaited<
  ReturnType<ReturnType<typeof useNuxtApp>["$trpc"]["reels"]["list"]["query"]>
>[number];

const { $trpc } = useNuxtApp();
const { data: user } = useMe();
const firstName = useFirstName(user);
const { greeting, greetingIcon, greetingColor } = useGreeting();

const reels = ref<ReelSummary[]>([]);
const isLoadingReels = ref(true);

const placeholderProjects = [
  { id: "placeholder-1", name: "Example project" },
  { id: "placeholder-2", name: "Client series" },
  { id: "placeholder-3", name: "Weekly drops" },
] as const;

async function loadReels(): Promise<void> {
  isLoadingReels.value = true;
  try {
    reels.value = await $trpc.reels.list.query();
  } finally {
    isLoadingReels.value = false;
  }
}

onMounted(() => {
  void loadReels();
});

function reelStatusLabel(reel: ReelSummary): string {
  if (reel.status === "processing") {
    return "Running signature";
  }

  if (reel.status === "uploading") {
    return "Uploading…";
  }

  if (reel.status === "failed") {
    return "Run failed";
  }

  const version = reel.latestVersionNumber ?? 1;
  return `Last run · v${version}`;
}

function reelTitle(reel: ReelSummary): string {
  return `Reel ${reel.id.slice(0, 8)}`;
}
</script>

<template>
  <div class="max-w-7xl px-6 pb-16 pt-14 md:px-8 md:pt-28">
    <h1
      class="flex items-center gap-3 text-2xl font-bold tracking-tight text-foreground md:text-3xl"
    >
      <v-icon :icon="greetingIcon" :class="greetingColor" size="36" />
      <span>{{ greeting }}, {{ firstName }}</span>
    </h1>

    <section v-if="isLoadingReels || reels.length > 0" class="mt-14">
      <div class="mb-4 flex items-center gap-1.5">
        <h2 class="text-sm font-medium text-muted-foreground">Recent</h2>
        <v-icon
          icon="lucide:chevron-right"
          size="16"
          class="text-muted-foreground"
        />
      </div>

      <div v-if="isLoadingReels" class="flex justify-center py-10">
        <v-progress-circular indeterminate color="primary" size="32" />
      </div>

      <div v-else class="home-card-row flex gap-4 overflow-x-auto pb-2">
        <NuxtLink
          v-for="reel in reels"
          :key="reel.id"
          :to="`/queue/${reel.id}`"
          class="home-reel-card group shrink-0 no-underline"
        >
          <div
            class="home-reel-card__frame overflow-hidden rounded-2xl bg-shell-ink"
          >
            <div class="relative aspect-9/16 w-[148px] md:w-[168px]">
              <video
                v-if="reel.mediaUrl"
                :src="reel.mediaUrl"
                class="size-full object-cover opacity-80"
                muted
                playsinline
                preload="metadata"
              />
              <div
                v-else
                class="flex size-full items-center justify-center bg-[#17171e]"
              >
                <v-icon
                  icon="lucide:clapperboard"
                  size="28"
                  class="text-white/40"
                />
              </div>
              <div
                class="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent px-3 pb-3 pt-8"
              >
                <p class="truncate text-sm font-medium text-white">
                  {{ reelTitle(reel) }}
                </p>
                <p class="mt-0.5 truncate text-xs text-white/70">
                  {{ reelStatusLabel(reel) }}
                </p>
              </div>
            </div>
          </div>
        </NuxtLink>
      </div>
    </section>

    <section class="mt-14">
      <div class="mb-4 flex items-center gap-1.5">
        <h2 class="text-sm font-medium text-muted-foreground">Projects</h2>
        <v-icon
          icon="lucide:chevron-right"
          size="16"
          class="text-muted-foreground"
        />
      </div>

      <div class="home-card-row flex gap-5 overflow-x-auto pb-2">
        <button
          v-for="project in placeholderProjects"
          :key="project.id"
          type="button"
          class="home-project-card group shrink-0 text-left"
          disabled
        >
          <div class="flex w-[132px] flex-col items-center gap-3 md:w-[148px]">
            <div
              class="flex size-[88px] items-center justify-center rounded-2xl bg-primary/10 transition-colors group-hover:bg-primary/15"
            >
              <v-icon icon="lucide:folder" size="40" class="text-primary" />
            </div>
            <span
              class="line-clamp-2 w-full text-center text-sm font-medium text-foreground"
            >
              {{ project.name }}
            </span>
          </div>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.home-card-row {
  scrollbar-width: thin;
  scroll-snap-type: x proximity;
}

.home-reel-card,
.home-project-card {
  scroll-snap-align: start;
}

.home-reel-card__frame {
  transition:
    transform 180ms ease,
    box-shadow 180ms ease;
}

.home-reel-card:hover .home-reel-card__frame {
  transform: translateY(-2px);
  box-shadow: 0 12px 32px rgb(0 0 0 / 0.28);
}

.home-project-card:disabled {
  cursor: default;
  opacity: 0.92;
}

@media (prefers-reduced-motion: reduce) {
  .home-reel-card__frame {
    transition: none;
  }

  .home-reel-card:hover .home-reel-card__frame {
    transform: none;
  }
}
</style>
