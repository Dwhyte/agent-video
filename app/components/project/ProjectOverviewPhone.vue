<script setup lang="ts">
import type { ProjectFirstCut, ProjectHeadline, ProjectHistoryRow, ProjectVersionView } from "~/features/review/projectPage";

/**
 * Phone Overview once an agent is picked: status line, one main action, then the History timeline.
 * Desktop keeps the cover + columns in ProjectOverview.
 */
const props = defineProps<{
  latest: ProjectVersionView;
  headline: ProjectHeadline | null;
  history: ProjectHistoryRow[];
  reviewTo: string | null;
  versionTo: (takeId: string) => string;
  agentName: string;
  firstCut: ProjectFirstCut | null;
  firstCutPhase: "ready" | "making" | null;
  firstCutElapsed: string;
  retrying: boolean;
}>();

const emit = defineEmits<{
  copyPrompt: [];
  retry: [];
}>();

const NuxtLink = resolveComponent("NuxtLink");

type Status = { tone: "ready" | "working" | "waiting"; icon: string; title: string; sub: string };

const status = computed<Status | null>(() => {
  if (props.firstCutPhase === "ready") {
    return {
      tone: "waiting",
      icon: "i-lucide-sparkles",
      title: `Ask ${props.agentName} for the first cut`,
      sub: `${props.agentName} is connected. Send it this prompt.`,
    };
  }

  if (props.firstCutPhase === "making") {
    return {
      tone: "working",
      icon: "i-lucide-loader-circle",
      title: `${props.agentName} is making V1`,
      sub: `In progress · ${props.firstCutElapsed}`,
    };
  }

  if (!props.headline) {
    return null;
  }

  return {
    tone: props.headline.tone,
    icon: props.headline.tone === "ready" ? "i-lucide-check" : "i-lucide-loader-circle",
    title: props.headline.title,
    sub: props.headline.sub,
  };
});

// Before V1 the server has no round to show, so the timeline gets a V1 placeholder on top.
const rows = computed<ProjectHistoryRow[]>(() => {
  if (!props.firstCutPhase) {
    return props.history;
  }

  const making = props.firstCutPhase === "making";

  return [
    {
      id: "first-cut",
      takeId: null,
      title: "V1",
      sub: making ? `In progress · ${props.firstCutElapsed}` : `Waiting on ${props.agentName}`,
      state: making ? "working" : "waiting",
    },
    ...props.history,
  ];
});

const badgeTone: Record<Status["tone"], string> = {
  ready: "bg-ok/12 text-ok shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--av-ok)_28%,transparent)]",
  working: "bg-link/12 text-link shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--av-link)_28%,transparent)]",
  waiting: "bg-link/12 text-link shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--av-link)_28%,transparent)]",
};

const dotTone: Record<ProjectHistoryRow["state"], string> = {
  latest: "bg-ok",
  working: "animate-pulse bg-link",
  waiting: "border border-dashed border-fg-5",
  earlier: "bg-fg-5",
  original: "bg-fg-5",
};

const primary = "h-12 w-full justify-center bg-fg text-[15px] font-semibold text-page hover:bg-fg-max";
const quiet = "h-12 w-full justify-center bg-line text-[15px] font-semibold text-fg hover:bg-line-2";
</script>

<template>
  <div class="flex flex-col">
    <div v-if="status" class="flex items-center gap-3.5">
      <span class="flex size-11 shrink-0 items-center justify-center rounded-full" :class="badgeTone[status.tone]">
        <UIcon :name="status.icon" class="size-5" :class="status.tone === 'working' ? 'animate-spin' : undefined" />
      </span>
      <span class="min-w-0 flex-1">
        <span class="block text-[19px] leading-tight font-semibold tracking-[-0.01em] text-pretty">{{ status.title }}</span>
        <span v-if="status.sub" class="mt-0.5 block truncate text-[13px] text-fg-4 tabular-nums">{{ status.sub }}</span>
      </span>
    </div>

    <template v-if="firstCutPhase === 'ready' && firstCut">
      <p class="mt-4 rounded-cover bg-raised px-3.5 py-3 text-[14px] leading-snug text-fg-2 shadow-[inset_0_0_0_1px_var(--av-hairline)]">
        {{ firstCut.prompt }}
      </p>
      <UButton type="button" icon="i-lucide-copy" color="neutral" variant="solid" :class="['mt-3', primary]" @click="emit('copyPrompt')">
        Copy prompt
      </UButton>
    </template>
    <UButton v-else-if="firstCutPhase === 'making' && reviewTo && latest.canPlay" :to="reviewTo" icon="i-lucide-play" color="neutral" variant="solid" :class="['mt-5', quiet]">
      Review Original
    </UButton>
    <UButton
      v-else-if="latest.previewFailed"
      type="button"
      icon="i-lucide-refresh-cw"
      color="neutral"
      variant="solid"
      :class="['mt-5', quiet]"
      :loading="retrying"
      @click="emit('retry')"
    >
      Preview failed · Try again
    </UButton>
    <UButton v-else-if="reviewTo && latest.canPlay" :to="reviewTo" icon="i-lucide-play" color="neutral" variant="solid" :class="['mt-5', primary]">
      Review {{ latest.label }}
    </UButton>
    <UButton v-else type="button" icon="i-lucide-loader-circle" color="neutral" variant="solid" disabled :class="['mt-5', quiet]" :ui="{ leadingIcon: 'animate-spin' }">
      Preparing preview
    </UButton>

    <section v-if="rows.length > 0" class="mt-7">
      <h2 class="text-[13px] font-medium text-fg-4">History</h2>
      <ol class="mt-3">
        <li v-for="(row, index) in rows" :key="row.id" class="relative">
          <span
            v-if="index < rows.length - 1"
            class="absolute top-[18px] bottom-[-8px] left-[4.5px] w-px bg-line"
            aria-hidden="true"
          />
          <component
            :is="row.takeId ? NuxtLink : 'div'"
            :to="row.takeId ? versionTo(row.takeId) : undefined"
            class="flex items-start gap-4 pb-5 text-fg no-underline"
          >
            <span class="relative mt-[6px] size-2.5 shrink-0 rounded-full" :class="dotTone[row.state]" aria-hidden="true" />
            <span class="min-w-0 flex-1">
              <span class="block truncate text-[15px] font-semibold" :class="row.state === 'waiting' ? 'text-fg-3' : undefined">{{ row.title }}</span>
              <span class="mt-0.5 block truncate text-[13px] text-fg-4 tabular-nums">{{ row.sub }}</span>
            </span>
            <UIcon v-if="row.state === 'original'" name="i-lucide-lock" class="mt-[3px] size-4 shrink-0 text-fg-5" />
            <UIcon v-else-if="row.takeId" name="i-lucide-chevron-right" class="mt-[3px] size-4 shrink-0 text-fg-4" />
          </component>
        </li>
      </ol>
    </section>
  </div>
</template>
