<script setup lang="ts">
type InspectScope = "all" | "this";
type Placement = "top" | "middle" | "lower-third";
type StyleFilter = "all" | "monoline" | "multiline";

const props = defineProps<{
  panel: string | null;
  captionCount: number;
}>();

const emit = defineEmits<{
  close: [];
}>();

const scope = ref<InspectScope>("all");
const styleFilter = ref<StyleFilter>("all");
const sizePx = ref(25);
const colour = ref("white");
const placement = ref<Placement>("lower-third");
const styleId = ref("clean");
const opacity = ref(100);
const speed = ref("1×");
const filter = ref("None");
const volume = ref(40);

const stylePresets = [
  {
    id: "clean",
    label: "Clean",
    filter: "monoline" as const,
    previewClass: "font-bold text-white",
  },
  {
    id: "outline",
    label: "Outline",
    filter: "monoline" as const,
    previewClass:
      "font-bold text-white [text-shadow:0_0_1px_white,0_0_1px_white]",
  },
  {
    id: "karaoke",
    label: "Karaoke",
    filter: "multiline" as const,
    previewClass: "font-bold text-white/50",
  },
  {
    id: "chip",
    label: "Chip",
    filter: "monoline" as const,
    previewClass: "rounded bg-white/20 px-1 text-[10px] font-bold text-white",
  },
  {
    id: "block",
    label: "Block",
    filter: "monoline" as const,
    previewClass: "bg-black px-1 text-[10px] font-bold text-white",
  },
  {
    id: "highlight",
    label: "Highlight",
    filter: "monoline" as const,
    previewClass: "bg-white px-1 text-[10px] font-bold text-black",
  },
  {
    id: "editorial",
    label: "Editorial",
    filter: "multiline" as const,
    previewClass: "font-serif italic text-white",
  },
  {
    id: "typewriter",
    label: "Typewriter",
    filter: "multiline" as const,
    previewClass: "font-mono text-white",
  },
];

const colourSwatches = [
  { id: "white", class: "bg-white" },
  { id: "ink", class: "bg-neutral-800 ring-1 ring-white/30" },
  { id: "purple", class: "bg-violet-500" },
  { id: "gold", class: "bg-amber-400" },
  { id: "green", class: "bg-emerald-500" },
];

const filteredStyles = computed(() =>
  stylePresets.filter(
    (preset) =>
      styleFilter.value === "all" || preset.filter === styleFilter.value,
  ),
);

const panelTitle = computed(() => {
  switch (props.panel) {
    case "style":
      return "Caption style";
    case "color":
      return "Colour";
    case "capSize":
      return "Caption size";
    case "picSize":
      return "Picture size";
    case "picOpacity":
      return "Opacity";
    case "place":
      return "Placement";
    case "take":
      return "Which take";
    case "speed":
      return "Speed";
    case "filter":
      return "Filter";
    case "vol":
      return "Music volume";
    case "fade":
      return "Fade in / out";
    case "duck":
      return "Duck under voice";
    case "exposure":
      return "Exposure";
    default:
      return "";
  }
});

const hasScope = computed(() =>
  ["style", "color", "capSize"].includes(props.panel ?? ""),
);

const panelHint = computed(() => {
  if (props.panel === "place") {
    return "This one only — placement is per caption.";
  }

  if (hasScope.value && scope.value === "all") {
    return "Reel-level. Every caption follows.";
  }

  return "";
});
</script>

<template>
  <div
    v-if="panel"
    class="flex max-w-[calc(100%-40px)] items-center gap-1.5 overflow-hidden rounded-[14px] border border-white/8 bg-[#17171e] p-1.5 shadow-[0_16px_40px_rgb(0_0_0_/_0.38)]"
    role="dialog"
    :aria-label="panelTitle"
  >
    <v-btn
      icon="lucide:chevron-left"
      variant="text"
      rounded="lg"
      density="compact"
      size="small"
      class="reel-panel-back shrink-0"
      aria-label="Close panel"
      @click="emit('close')"
    />

    <div
      class="flex h-[22px] shrink-0 items-center border-r border-white/12 pr-1.5 text-[11.5px] font-semibold whitespace-nowrap text-[#7a7a86]"
    >
      {{ panelTitle }}
    </div>

    <v-btn-toggle
      v-if="hasScope"
      v-model="scope"
      mandatory
      density="compact"
      rounded="lg"
      class="reel-panel-toggle shrink-0"
    >
      <v-btn value="all" size="x-small" class="text-none text-[11px]">
        All {{ captionCount }}
      </v-btn>
      <v-btn value="this" size="x-small" class="text-none text-[11px]">
        This one
      </v-btn>
    </v-btn-toggle>

    <div v-if="panel === 'color'" class="flex items-center gap-1.5 px-1">
      <button
        v-for="swatch in colourSwatches"
        :key="swatch.id"
        type="button"
        class="size-6 shrink-0 rounded-full transition-transform hover:scale-110"
        :class="[
          swatch.class,
          colour === swatch.id
            ? 'ring-2 ring-white ring-offset-1 ring-offset-[#17171e]'
            : '',
        ]"
        :aria-label="swatch.id"
        :aria-pressed="colour === swatch.id"
        @click="colour = swatch.id"
      />
    </div>

    <div v-else-if="panel === 'style'" class="flex min-w-0 items-center gap-1.5">
      <v-btn-toggle
        v-model="styleFilter"
        mandatory
        density="compact"
        rounded="lg"
        class="reel-panel-toggle shrink-0"
      >
        <v-btn value="all" size="x-small" class="text-none text-[11px]">
          All
        </v-btn>
        <v-btn value="monoline" size="x-small" class="text-none text-[11px]">
          Monoline
        </v-btn>
        <v-btn value="multiline" size="x-small" class="text-none text-[11px]">
          Multiline
        </v-btn>
      </v-btn-toggle>

      <div class="flex items-center gap-1 overflow-x-auto">
        <button
          v-for="preset in filteredStyles"
          :key="preset.id"
          type="button"
          class="flex h-12 w-[4.5rem] shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border transition-colors"
          :class="
            styleId === preset.id
              ? 'border-white bg-white/10'
              : 'border-white/15 bg-white/5 hover:bg-white/10'
          "
          :aria-label="preset.label"
          :aria-pressed="styleId === preset.id"
          @click="styleId = preset.id"
        >
          <span class="text-xs leading-none" :class="preset.previewClass">
            Aa
          </span>
          <span class="text-[9px] text-white/50">{{ preset.label }}</span>
        </button>
      </div>
    </div>

    <div
      v-else-if="panel === 'capSize' || panel === 'picSize'"
      class="flex w-44 items-center gap-2.5 px-2"
    >
      <v-slider
        v-model="sizePx"
        :min="panel === 'picSize' ? 70 : 14"
        :max="panel === 'picSize' ? 240 : 46"
        :step="panel === 'picSize' ? 6 : 2"
        hide-details
        color="white"
        track-color="rgba(255,255,255,0.2)"
        thumb-color="white"
        class="reel-panel-slider min-w-0 grow"
      />
      <span class="w-11 shrink-0 text-[11.5px] font-semibold tabular-nums text-[#ececef]">
        {{ sizePx }}{{ panel === "picSize" ? "px" : "px" }}
      </span>
    </div>

    <div
      v-else-if="panel === 'picOpacity' || panel === 'duck'"
      class="flex w-44 items-center gap-2.5 px-2"
    >
      <v-slider
        v-model="opacity"
        :min="0"
        :max="panel === 'duck' ? 90 : 100"
        :step="5"
        hide-details
        color="white"
        track-color="rgba(255,255,255,0.2)"
        thumb-color="white"
        class="reel-panel-slider min-w-0 grow"
      />
      <span class="w-11 shrink-0 text-[11.5px] font-semibold tabular-nums text-[#ececef]">
        {{ opacity }}%
      </span>
    </div>

    <div
      v-else-if="panel === 'vol'"
      class="flex w-44 items-center gap-2.5 px-2"
    >
      <v-slider
        v-model="volume"
        :min="0"
        :max="100"
        :step="5"
        hide-details
        color="white"
        track-color="rgba(255,255,255,0.2)"
        thumb-color="white"
        class="reel-panel-slider min-w-0 grow"
      />
      <span class="w-11 shrink-0 text-[11.5px] font-semibold tabular-nums text-[#ececef]">
        {{ volume }}%
      </span>
    </div>

    <div v-else-if="panel === 'place'" class="flex items-center gap-1">
      <v-btn-toggle
        v-model="placement"
        mandatory
        density="compact"
        rounded="lg"
        class="reel-panel-toggle shrink-0"
      >
        <v-btn value="top" size="x-small" class="text-none text-[11px]">
          Top
        </v-btn>
        <v-btn value="middle" size="x-small" class="text-none text-[11px]">
          Middle
        </v-btn>
        <v-btn
          value="lower-third"
          size="x-small"
          class="text-none text-[11px]"
        >
          Lower third
        </v-btn>
      </v-btn-toggle>
    </div>

    <div v-else-if="panel === 'speed'" class="flex items-center gap-1">
      <v-btn-toggle
        v-model="speed"
        mandatory
        density="compact"
        rounded="lg"
        class="reel-panel-toggle shrink-0"
      >
        <v-btn
          v-for="option in ['0.5×', '1×', '1.5×', '2×']"
          :key="option"
          :value="option"
          size="x-small"
          class="text-none text-[11px]"
        >
          {{ option }}
        </v-btn>
      </v-btn-toggle>
    </div>

    <div v-else-if="panel === 'filter'" class="flex items-center gap-1">
      <v-btn-toggle
        v-model="filter"
        mandatory
        density="compact"
        rounded="lg"
        class="reel-panel-toggle shrink-0"
      >
        <v-btn
          v-for="option in ['None', 'Warm', 'Cool', 'Faded']"
          :key="option"
          :value="option"
          size="x-small"
          class="text-none text-[11px]"
        >
          {{ option }}
        </v-btn>
      </v-btn-toggle>
    </div>

    <div v-else-if="panel === 'take'" class="flex items-center gap-1">
      <v-btn
        v-for="take in ['Take 1', 'Take 2', 'Take 4']"
        :key="take"
        variant="text"
        density="compact"
        slim
        rounded="lg"
        size="small"
        class="text-none text-[11px] text-[#d9d9df]"
      >
        {{ take }}
      </v-btn>
    </div>

    <div
      v-if="panelHint"
      class="max-w-[170px] px-2 text-[10.5px] leading-snug text-[#7a7a86]"
    >
      {{ panelHint }}
    </div>
  </div>
</template>

<style scoped>
.reel-panel-back.v-btn {
  width: 34px;
  height: 38px;
  color: #ececef;
}

.reel-panel-back :deep(.v-icon) {
  font-size: 17px;
  color: #ececef;
}

:deep(.reel-panel-toggle) {
  background: rgb(255 255 255 / 0.06);
}

:deep(.reel-panel-toggle .v-btn) {
  color: rgb(255 255 255 / 0.55);
}

:deep(.reel-panel-toggle .v-btn--active) {
  background: rgb(255 255 255 / 0.12) !important;
  color: white !important;
}

:deep(.reel-panel-slider .v-slider-track__fill) {
  opacity: 1;
}
</style>
