<script setup lang="ts">
import { Tippy } from "vue-tippy";
import {
  type AppFloatingLocation,
  type AppFloatingTrigger,
  closeOtherFloatingMenus,
  mapLocationToPlacement,
  useFloatingEscapeKey,
  useFloatingMenuRegistry,
} from "~/composables/useTippyFloating";

defineOptions({
  inheritAttrs: false,
});

const open = defineModel<boolean>({ default: false });

const emit = defineEmits<{
  hidden: [];
}>();

const props = withDefaults(
  defineProps<{
    location?: AppFloatingLocation;
    trigger?: AppFloatingTrigger;
    theme?: "app-headless" | "app-tooltip";
    interactive?: boolean;
    offset?: number;
    disabled?: boolean;
    openDelay?: number;
    closeDelay?: number;
    hideOnClick?: boolean | "toggle";
    /** When true, opening closes other registered click menus on the page. */
    exclusive?: boolean;
  }>(),
  {
    location: "bottom start",
    trigger: "click",
    theme: "app-headless",
    interactive: true,
    offset: 6,
    disabled: false,
    openDelay: 0,
    closeDelay: 0,
    hideOnClick: true,
    exclusive: true,
  },
);

const surfaceId = useId();

const tippyRef = ref<{
  show: () => void;
  hide: () => void;
  disable: () => void;
  enable: () => void;
} | null>(null);

const placement = computed(() => mapLocationToPlacement(props.location));
const delay = computed(() => [props.openDelay, props.closeDelay] as [number, number]);
const tippyOffset = computed(() => [0, props.offset] as [number, number]);

const registerExclusive = computed(
  () => props.exclusive && props.trigger === "click",
);

useFloatingMenuRegistry(surfaceId, open, registerExclusive);
useFloatingEscapeKey(open);

let suppressOpenSync = false;

function appendToBody(): HTMLElement {
  return document.body;
}

function handleShow(): false | void {
  if (props.disabled) {
    return false;
  }

  if (registerExclusive.value) {
    closeOtherFloatingMenus(surfaceId);
  }

  suppressOpenSync = true;
  open.value = true;
  suppressOpenSync = false;
}

function handleHide(): void {
  suppressOpenSync = true;
  open.value = false;
  suppressOpenSync = false;
}

function handleHidden(): void {
  emit("hidden");
}

watch(open, (isOpen) => {
  if (suppressOpenSync || !tippyRef.value) {
    return;
  }

  if (isOpen) {
    tippyRef.value.show();
  } else {
    tippyRef.value.hide();
  }
});

watch(
  () => props.disabled,
  (disabled) => {
    if (!tippyRef.value) {
      return;
    }

    if (disabled) {
      tippyRef.value.disable();
      open.value = false;
    } else {
      tippyRef.value.enable();
    }
  },
  { immediate: true },
);

const triggerProps = computed(() => ({
  "aria-expanded": open.value,
}));
</script>

<template>
  <ClientOnly>
    <Tippy
      ref="tippyRef"
      tag="span"
      class="inline-flex max-w-full"
      :trigger="trigger"
      :interactive="interactive"
      :placement="placement"
      :theme="theme"
      :offset="tippyOffset"
      :delay="delay"
      :duration="[280, 280]"
      :hide-on-click="hideOnClick"
      :arrow="false"
      animation="fade"
      max-width="none"
      :z-index="4000"
      :append-to="appendToBody"
      :on-show="handleShow"
      :on-hide="handleHide"
      :on-hidden="handleHidden"
    >
      <slot name="trigger" :props="triggerProps" :open="open" />

      <template #content>
        <div class="app-floating-surface-panel">
          <slot name="content" />
        </div>
      </template>
    </Tippy>

    <template #fallback>
      <span class="inline-flex max-w-full">
        <slot name="trigger" :props="triggerProps" :open="open" />
      </span>
    </template>
  </ClientOnly>
</template>
