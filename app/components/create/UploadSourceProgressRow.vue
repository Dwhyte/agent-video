<script setup lang="ts">
import {
  formatSourceMeta,
  sourceDisplayTitle,
  sourceKindLabel,
  type PendingReelFile,
} from "~/lib/reelUpload";

const props = withDefaults(
  defineProps<{
    file: PendingReelFile;
    variant: "pick" | "uploading" | "ready";
    disabled?: boolean;
  }>(),
  {
    disabled: false,
  },
);

const emit = defineEmits<{
  remove: [];
}>();

const isImage = computed(() => props.file.file.type.startsWith("image/"));

const thumbMuted = computed(
  () =>
    props.variant === "uploading" &&
    (props.file.status === "queued" || props.file.status === "uploading"),
);

const progressPercent = computed(() => {
  if (props.file.status === "done" || props.file.status === "captioned") {
    return 100;
  }

  return props.file.progress;
});

const statusLabel = computed(() => {
  if (props.variant === "ready") {
    return "Captioned";
  }

  if (props.variant === "pick") {
    return "Ready";
  }

  if (props.file.status === "done") {
    return "Done";
  }

  if (props.file.status === "uploading") {
    return `${props.file.progress}%`;
  }

  return "0%";
});

const statusClass = computed(() => {
  if (props.variant === "ready") {
    return "text-success font-semibold";
  }

  if (props.file.status === "done") {
    return "text-success font-semibold";
  }

  if (props.file.status === "uploading") {
    return "text-primary font-semibold";
  }

  return "text-muted-foreground";
});

const barClass = computed(() => {
  if (props.file.status === "done" || props.file.status === "captioned") {
    return "bg-success";
  }

  return "bg-primary";
});

const displayName = computed(() =>
  props.variant === "ready"
    ? sourceDisplayTitle(props.file.file.name)
    : props.file.file.name,
);

const showNoSound = computed(() => props.file.hasAudio === false);
</script>

<template>
  <div
    class="upload-source-item border-border flex min-h-11 items-center gap-3 rounded-lg border bg-[#fafafa] p-2.5"
  >
    <div
      class="h-9 w-7 shrink-0 overflow-hidden rounded-md"
      :class="thumbMuted ? 'bg-muted' : 'bg-muted'"
    >
      <img
        v-if="isImage"
        :src="file.previewUrl"
        :alt="file.file.name"
        class="h-full w-full object-cover"
        :class="thumbMuted ? 'opacity-40 grayscale' : ''"
      />
      <video
        v-else
        :src="file.previewUrl"
        class="h-full w-full object-cover"
        :class="thumbMuted ? 'opacity-40 grayscale' : ''"
        muted
        playsinline
        preload="metadata"
      />
    </div>

    <div class="min-w-0 flex-1">
      <div class="flex min-w-0 items-center gap-2">
        <p class="text-body-sm min-w-0 flex-1 truncate font-medium text-[#3f3f46]">
          {{ displayName }}
        </p>
        <v-chip
          v-if="showNoSound"
          size="x-small"
          color="warning"
          variant="tonal"
          label
          :ripple="false"
          class="shrink-0"
        >
          No sound
        </v-chip>

        <template v-if="variant === 'pick'">
          <div
            class="text-muted-foreground flex shrink-0 items-center gap-3 text-body-sm"
          >
            <span class="tabular-nums">{{ formatSourceMeta(file) }}</span>
            <span>{{ statusLabel }}</span>
            <v-btn
              icon
              variant="tonal"
              density="compact"
              rounded="lg"
              size="small"
              class="ms-0!"
              :disabled="disabled"
              aria-label="Remove file"
              @click="emit('remove')"
            >
              <v-icon icon="lucide:x" size="14" class="text-muted-foreground" />
            </v-btn>
          </div>
        </template>

        <template v-else-if="variant === 'uploading'">
          <span
            class="text-muted-foreground me-2 shrink-0 text-body-sm tabular-nums"
          >
            {{ formatSourceMeta(file) }}
          </span>
          <span
            class="shrink-0 text-body-sm tabular-nums"
            :class="statusClass"
          >
            {{ statusLabel }}
          </span>
        </template>

        <template v-else>
          <span
            class="text-muted-foreground shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs font-medium"
          >
            {{ sourceKindLabel(file) }}
          </span>
          <span class="shrink-0 text-body-sm" :class="statusClass">
            {{ statusLabel }}
          </span>
        </template>
      </div>

      <div
        v-if="variant === 'uploading'"
        class="bg-muted mt-2 h-1 overflow-hidden rounded-full"
      >
        <div
          class="h-full rounded-full transition-[width] duration-200 ease-out"
          :class="barClass"
          :style="{ width: `${progressPercent}%` }"
        />
      </div>
    </div>
  </div>
</template>
