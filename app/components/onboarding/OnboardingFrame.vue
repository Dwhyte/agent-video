<script setup lang="ts">
withDefaults(
    defineProps<{
        mode?: 'flow' | 'welcome' | 'center';
        contentWidth?: number;
        showSignOut?: boolean;
    }>(),
    { mode: 'flow', contentWidth: 440 },
);

defineSlots<{
    header?: () => unknown;
    default?: () => unknown;
    footer?: () => unknown;
}>();
</script>

<template>
    <div class="onboarding-frame" :class="`onboarding-frame--${mode}`" :style="{ '--onboarding-content-width': `${contentWidth}px` }">
        <aside class="onboarding-hero" aria-hidden="true">
            <div class="onboarding-hero-placeholder">
                <UIcon name="i-lucide-image" class="size-6 text-[#8a8a8a]" />
                <p>
                    Drop a still from a real reel<br /><span class="text-[12px] text-[#fafafa]"
                        >or <span class="underline underline-offset-2">browse files</span></span
                    >
                </p>
            </div>
        </aside>
        <main class="onboarding-panel">
            <div class="onboarding-content">
                <header
                    v-if="$slots.header || showSignOut"
                    class="onboarding-mobile-header"
                    :class="{ 'onboarding-mobile-header--sign-out': showSignOut }"
                >
                    <div class="onboarding-header-navigation"><slot name="header" /></div>
                    <OnboardingSignOut v-if="showSignOut" />
                </header>
                <div class="onboarding-body"><slot /></div>
                <footer v-if="$slots.footer" class="onboarding-footer">
                    <slot name="footer" />
                </footer>
            </div>
        </main>
    </div>
</template>

<style scoped>
.onboarding-frame {
    position: relative;
    isolation: isolate;
    min-height: 100svh;
    background: #000;
    color: #fafafa;
    font-family: 'Inter', ui-sans-serif, system-ui, sans-serif;
    font-size: 14px;
    line-height: 1.45;
    -webkit-font-smoothing: antialiased;
}
.onboarding-hero {
    display: none;
}
.onboarding-hero-placeholder {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    text-align: center;
    font-size: 13px;
    color: #d4d4d4;
}
.onboarding-header-navigation {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: center;
    gap: 12px;
}
.onboarding-panel {
    position: relative;
    z-index: 1;
    min-height: 100svh;
}
.onboarding-content {
    display: flex;
    flex-direction: column;
    width: 100%;
    min-height: 100svh;
    padding: max(16px, env(safe-area-inset-top)) 20px max(34px, env(safe-area-inset-bottom));
}
.onboarding-mobile-header {
    display: flex;
    min-height: 44px;
    gap: 12px;
    flex-shrink: 0;
    align-items: center;
}
.onboarding-body {
    display: flex;
    flex: 1;
    min-width: 0;
    flex-direction: column;
}
.onboarding-footer {
    margin-top: auto;
    padding-top: 24px;
}
.onboarding-frame--welcome .onboarding-hero {
    position: absolute;
    inset: 0;
    display: block;
    background: linear-gradient(to bottom, #242424, #171717 40%, #000 78%);
}
.onboarding-frame--welcome .onboarding-hero-placeholder {
    padding-bottom: 260px;
    opacity: 0.6;
}
.onboarding-frame--welcome .onboarding-content {
    padding-inline: 24px;
    padding-bottom: max(40px, env(safe-area-inset-bottom));
}
.onboarding-frame--welcome .onboarding-body {
    flex: none;
    margin-top: auto;
    padding-top: 72px;
}
.onboarding-frame--center .onboarding-content {
    align-items: center;
    justify-content: center;
    padding-inline: 24px;
}
.onboarding-frame--center .onboarding-body {
    flex: none;
}
.onboarding-frame--center .onboarding-footer {
    position: absolute;
    right: 24px;
    bottom: max(48px, env(safe-area-inset-bottom));
    left: 24px;
    margin: 0;
    padding: 0;
    text-align: center;
}
@media (min-width: 960px) {
    .onboarding-frame {
        display: grid;
        grid-template-columns: 1fr 1fr;
        background: #0a0a0a;
    }
    .onboarding-hero,
    .onboarding-frame--welcome .onboarding-hero {
        position: relative;
        display: block;
        background: linear-gradient(to right, #1f1f1f 60%, #0a0a0a);
    }
    .onboarding-frame--welcome .onboarding-hero-placeholder {
        padding: 0;
        opacity: 1;
    }
    .onboarding-panel {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 48px;
    }
    .onboarding-content,
    .onboarding-frame--welcome .onboarding-content,
    .onboarding-frame--center .onboarding-content {
        min-height: 0;
        max-width: var(--onboarding-content-width);
        padding: 0;
    }
    .onboarding-mobile-header {
        display: none;
    }
    .onboarding-mobile-header--sign-out {
        position: absolute;
        top: 20px;
        right: 24px;
        display: flex;
    }
    .onboarding-mobile-header--sign-out .onboarding-header-navigation {
        display: none;
    }
    .onboarding-body,
    .onboarding-frame--welcome .onboarding-body {
        flex: none;
        margin: 0;
        padding: 0;
    }
    .onboarding-footer {
        margin: 0;
        padding-top: 20px;
    }
    .onboarding-frame--center .onboarding-footer {
        position: static;
        padding-top: 28px;
    }
}
</style>
