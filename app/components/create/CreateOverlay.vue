<script setup lang="ts">
import CreateActionMenu from "~/components/create/CreateActionMenu.vue";
import { useCreateSheet } from "~/composables/useCreateSheet";

const { menuOpen, openUploadDialog, openProjectDialog } = useCreateSheet();
</script>

<template>
  <v-dialog
    v-model="menuOpen"
    scrim="#ffffff"
    opacity="1"
    class="create-action-overlay"
    content-class="create-action-dialog"
  >
    <div class="">
      <CreateActionMenu
        @upload="openUploadDialog"
        @new-project="openProjectDialog"
      />
    </div>
  </v-dialog>
</template>
