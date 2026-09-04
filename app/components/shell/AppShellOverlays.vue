<script setup lang="ts">
import { useDisplay } from "vuetify";

import AppSnackbar from "~/components/AppSnackbar.vue";
import AppToaster from "~/components/AppToaster.vue";
import MobileBottomSheet from "~/components/adaptive/MobileBottomSheet.vue";
import UploadFootageDialog from "~/components/create/UploadFootageDialog.vue";
import NotificationsDrawer from "~/components/shell/NotificationsDrawer.vue";
import SignatureBookDialog from "~/components/shell/SignatureBookDialog.vue";

const display = useDisplay();
const { open: sheetOpen } = useAppBottomSheet();
const isDesktop = computed(() => display.mdAndUp.value);
</script>

<template>
  <UploadFootageDialog />
  <MobileBottomSheet v-if="!isDesktop" v-model:open="sheetOpen" />
  <SignatureBookDialog />
  <NotificationsDrawer />
  <AppToaster />
  <AppSnackbar />
</template>
