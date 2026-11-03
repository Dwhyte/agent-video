<script setup lang="ts">
import { useLogout } from '~/features/auth/mutations';
const { mutateAsync: signOut, isPending } = useLogout();
const errorMessage = ref('');
async function leave(): Promise<void> {
    errorMessage.value = '';
    try {
        await signOut();
        await navigateTo('/login');
    } catch {
        errorMessage.value = 'Could not sign out. Please try again.';
    }
}
</script>

<template>
    <div class="flex flex-col items-end gap-1">
        <UButton
            label="Sign out"
            icon="i-lucide-log-out"
            color="neutral"
            variant="solid"
            :loading="isPending"
            :disabled="isPending"
            class="min-h-11 rounded-control px-3 text-[13px] bg-[#262626] text-[#fafafa] hover:bg-[#333333] active:bg-[#333333] disabled:bg-[#262626]"
            :ui="{ leadingIcon: 'size-4' }"
            @click="leave"
        />
        <p v-if="errorMessage" role="alert" class="text-error max-w-60 text-right text-xs">{{ errorMessage }}</p>
    </div>
</template>
