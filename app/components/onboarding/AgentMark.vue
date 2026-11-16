<script setup lang="ts">
import claudeLogo from '~/assets/images/agents/claude.svg?url';
import codexLogo from '~/assets/images/agents/openai.svg?url';
import grokLogo from '~/assets/images/agents/grok.svg?url';

const props = defineProps<{
    kind: string;
    size?: 'row' | 'header' | 'success' | 'tile' | 'well';
    surface?: 'dark' | 'light';
}>();
const logos: Record<string, { src: string; invert: boolean; name: string }> = {
  claude: { src: claudeLogo, invert: false, name: 'Claude' },
  chatgpt: { src: codexLogo, invert: true, name: 'ChatGPT' },
  codex: { src: codexLogo, invert: true, name: 'Codex' },
  grok: { src: grokLogo, invert: true, name: 'Grok' },
  grok_bot: { src: grokLogo, invert: true, name: 'Grok' },
};
const logo = computed(() => logos[props.kind]);
const sizeClass = computed(() => {
  if (props.size === 'success') {
    return 'size-8 min-[960px]:size-[30px]';
  }

  if (props.size === 'header') {
    return 'size-6';
  }

  if (props.size === 'tile') {
    return 'size-4';
  }

  if (props.size === 'well') {
    return 'size-[18px]';
  }

  return 'size-5';
});
</script>

<template>
    <img v-if="logo" :src="logo.src" :alt="logo.name" class="shrink-0 object-contain" :class="[sizeClass, !logo.invert || surface === 'light' ? '' : surface === 'dark' ? 'invert' : 'dark:invert']" />
    <UIcon v-else name="i-lucide-laptop" class="shrink-0 text-fg-3" :class="size === 'header' ? 'size-6' : 'size-[18px]'" />
</template>
