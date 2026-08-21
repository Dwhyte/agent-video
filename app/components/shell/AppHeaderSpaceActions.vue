<script setup lang="ts"></script>

<template>
  <div class="flex items-center gap-1.5">
    <v-btn
      icon
      variant="text"
      rounded="lg"
      density="comfortable"
      aria-label="Filter"
    >
      <v-icon icon="lucide:list-filter" size="18" />
    </v-btn>

    <v-btn
      variant="outlined"
      rounded="lg"
      density="comfortable"
      class="text-muted-foreground"
    >
      Grid
      <template #append>
        <v-icon icon="lucide:chevron-down" size="16" />
      </template>
    </v-btn>

    <v-btn
      icon
      variant="text"
      rounded="lg"
      density="comfortable"
      aria-label="Explore"
    >
      <v-icon icon="lucide:compass" size="18" />
    </v-btn>

    <v-btn
      icon
      variant="flat"
      rounded="lg"
      density="comfortable"
      class="bg-primary/15"
      aria-label="Invite"
    >
      <v-icon icon="lucide:user-plus" size="18" class="text-primary" />
    </v-btn>

    <v-btn
      icon
      variant="text"
      rounded="lg"
      density="comfortable"
      aria-label="More"
    >
      <v-icon icon="lucide:ellipsis-vertical" size="18" />
    </v-btn>
  </div>
</template>
