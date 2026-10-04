<script setup lang="ts">
import { Icon } from "@iconify/vue";
import { useInitiateGoogleOAuth, useSendMagicLink } from "~/features/auth/mutations";
import { validateLoginEmail } from "~/features/auth/schemas";

const props = withDefaults(
  defineProps<{
    mode?: "login" | "signup";
    name?: string;
  }>(),
  {
    mode: "login",
    name: "",
  },
);

const emit = defineEmits<{
  sent: [email: string];
}>();

const stage = ref<"form" | "sent">("form");
const email = ref("");
const signupName = ref(props.name);
const emailError = ref<string | null>(null);
const formError = ref<string | null>(null);

const { send, isPending: sendingMagicLink } = useSendMagicLink();
const { open: openGoogle, isPending: googleLoading } = useInitiateGoogleOAuth();

const sentEmailDisplay = computed(() => {
  const trimmed = email.value.trim();

  return trimmed !== "" ? trimmed : "your inbox";
});

const googleLabel = computed(() =>
  props.mode === "signup" ? "Sign up with Google" : "Sign in with Google",
);

const submitLabel = computed(() => (props.mode === "signup" ? "Sign up" : "Sign in"));

async function submitMagicLink(): Promise<void> {
  formError.value = null;
  emailError.value = null;

  const validation = validateLoginEmail(email.value);

  if (validation !== true) {
    emailError.value = validation;
    return;
  }

  try {
    await send(
      email.value.trim(),
      props.mode === "signup" ? signupName.value.trim() || undefined : undefined,
    );
    stage.value = "sent";
    emit("sent", email.value.trim());
  } catch (error) {
    formError.value =
      error instanceof Error ? error.message : "Unable to send magic link.";
  }
}

async function resendMagicLink(): Promise<void> {
  formError.value = null;

  try {
    await send(
      email.value.trim(),
      props.mode === "signup" ? signupName.value.trim() || undefined : undefined,
    );
  } catch (error) {
    formError.value =
      error instanceof Error ? error.message : "Unable to resend magic link.";
  }
}

async function startGoogleSignIn(): Promise<void> {
  formError.value = null;

  try {
    await openGoogle();
  } catch (error) {
    formError.value =
      error instanceof Error ? error.message : "Unable to open Google sign-in.";
  }
}

function backToForm(): void {
  stage.value = "form";
  formError.value = null;
}
</script>

<template>
  <div class="w-full">
    <template v-if="stage === 'form'">
      <UButton
        variant="outline"
        color="neutral"
        size="lg"
        block
        :loading="googleLoading"
        :disabled="sendingMagicLink"
        @click="startGoogleSignIn"
      >
        <Icon icon="flat-color-icons:google" class="mr-2 size-5 shrink-0" />
        {{ googleLabel }}
      </UButton>

      <p class="my-5 text-center text-sm text-[var(--ui-text-muted)]">
        or
      </p>

      <UInput
        v-if="mode === 'signup'"
        v-model="signupName"
        placeholder="Name"
        size="lg"
        class="mb-3 w-full"
        autocomplete="name"
      />

      <UFormField :error="emailError ?? undefined">
        <UInput
          v-model="email"
          type="email"
          placeholder="Email"
          size="lg"
          class="w-full"
          autocomplete="email"
          @keyup.enter="submitMagicLink"
        />
      </UFormField>

      <UAlert
        v-if="formError"
        color="error"
        variant="soft"
        class="mt-4"
        :title="formError"
      />

      <UButton
        color="neutral"
        size="lg"
        block
        class="mt-5 bg-neutral-950 text-white hover:bg-neutral-800"
        :loading="sendingMagicLink"
        :disabled="googleLoading"
        @click="submitMagicLink"
      >
        {{ submitLabel }}
      </UButton>
    </template>

    <template v-else>
      <h2 class="text-2xl font-semibold tracking-tight text-[var(--ui-text-highlighted)]">
        Check your email
      </h2>
      <p class="mt-3 text-[15px] leading-relaxed text-[var(--ui-text-muted)]">
        We sent a sign-in link to
        <span class="font-medium text-[var(--ui-text-highlighted)]">{{ sentEmailDisplay }}</span>.
        It expires in 15 minutes.
      </p>

      <UAlert
        v-if="formError"
        color="error"
        variant="soft"
        class="mt-4"
        :title="formError"
      />

      <UButton
        variant="link"
        color="neutral"
        class="mt-4 px-0"
        @click="backToForm"
      >
        Use a different email
      </UButton>

      <UButton
        color="neutral"
        size="lg"
        block
        class="mt-4 bg-neutral-950 text-white hover:bg-neutral-800"
        :loading="sendingMagicLink"
        @click="resendMagicLink"
      >
        Resend link
      </UButton>
    </template>
  </div>
</template>
