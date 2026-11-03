<script setup lang="ts">
import claudeLogo from '~/assets/images/agents/claude.svg?url';
import codexLogo from '~/assets/images/agents/openai.svg?url';
import grokLogo from '~/assets/images/agents/grok.svg?url';

const props = defineProps<{
    kind: string;
    size?: 'row' | 'header' | 'success';
}>();
const logos: Record<string, { src: string; invert: boolean; name: string }> = {
    claude: { src: claudeLogo, invert: false, name: 'Claude' },
    codex: { src: codexLogo, invert: true, name: 'Codex' },
    grok: { src: grokLogo, invert: true, name: 'Grok' },
};
const logo = computed(() => logos[props.kind]);
const sizeClass = computed(() => (props.size === 'success' ? 'size-8 min-[960px]:size-[30px]' : props.size === 'header' ? 'size-6' : 'size-5'));
</script>

<template>
    <img v-if="logo" :src="logo.src" :alt="logo.name" class="shrink-0 object-contain" :class="[sizeClass, logo.invert ? 'invert' : '']" />
    <UIcon v-else name="i-lucide-laptop" class="shrink-0 text-[#a3a3a3]" :class="size === 'header' ? 'size-6' : 'size-[18px]'" />
</template>
