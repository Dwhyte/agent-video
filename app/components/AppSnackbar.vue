<script setup lang="ts">
import { useSnackbar } from "~/composables/useSnackbar";

const { message, color, visible, hideSnackbar } = useSnackbar();

const contentClass = computed(
  () => `toast-host-content bg-${color.value}`,
);
</script>

<template>
  <v-snackbar
    :model-value="visible"
    :timeout="3200"
    location="bottom end"
    :content-class="contentClass"
    @update:model-value="hideSnackbar"
  >
    {{ message }}
  </v-snackbar>
</template>
