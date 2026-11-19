<script setup lang="ts">
import type { AppTopBar } from "~/composables/useAppChrome";
import CrumbBar from "~/components/shell/CrumbBar.vue";
import ConnectionDrawer from "~/components/settings/ConnectionDrawer.vue";
import SettingsAccount from "~/components/settings/SettingsAccount.vue";
import SettingsConfirm from "~/components/settings/SettingsConfirm.vue";
import SettingsReconnect from "~/components/settings/SettingsReconnect.vue";
import SettingsConnections from "~/components/settings/SettingsConnections.vue";
import SettingsMenu from "~/components/settings/SettingsMenu.vue";
import SettingsPreferences from "~/components/settings/SettingsPreferences.vue";
import { useDeleteAccount, useUpdateAccountName } from "~/features/account/mutations";
import { useAccountSummary } from "~/features/account/queries";
import { useLogout } from "~/features/auth/mutations";
import { useMe } from "~/features/auth/queries";
import { resolveMcpUrl } from "~/features/connections/endpoint";
import { useIssueConnection, useRevokeConnection, useUpdateConnection } from "~/features/connections/mutations";
import {
  agentLabel,
  apiKind,
  usesKey,
  type AgentChoice,
  type ListedConnection,
} from "~/features/connections/presentation";
import { useConnections } from "~/features/connections/queries";
import { workspaceHome } from "#shared/workspacePaths";

definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

type SettingsTab = "account" | "preferences" | "connections";
type DrawerPurpose = "new" | "edit" | "instructions" | "reconnect";
type DrawerPhase = "form" | "instructions";

type DrawerState = {
  open: boolean;
  purpose: DrawerPurpose;
  phase: DrawerPhase;
  connectionId: string | null;
  tokenKind: string;
  name: string;
  note: string;
  instructions: string | null;
  reconnecting: boolean;
  busy: boolean;
  error: string;
};

const route = useRoute();
const router = useRouter();
const config = useRuntimeConfig();
const { data: user } = useMe();
const { showSnackbar } = useSnackbar();
const { data: summary } = useAccountSummary();
const { data: connections, asyncStatus, refetch: refreshConnections } = useConnections();
const { mutateAsync: logout, isPending: loggingOut } = useLogout();
const updateName = useUpdateAccountName();
const removeAccount = useDeleteAccount();
const issue = useIssueConnection();
const updateConnection = useUpdateConnection();
const revoke = useRevokeConnection();

const desktop = ref(true);
const NAME_SAVE_MS = 1200;
const nameDraft = ref("");
const savingName = ref(false);
const acknowledgedName = ref<string | null>(null);
let nameSaveTimer: number | null = null;
let nameSaveRequest = 0;
const deleteOpen = ref(false);
const deleteError = ref("");
const revokeId = ref<string | null>(null);
const revokeError = ref("");
const reconnect = ref<{
  id: string;
  name: string;
  kind: string;
  phase: "confirm" | "ready";
  instructions: string | null;
  error: string;
} | null>(null);
const drawer = ref<DrawerState | null>(null);

/** The open section, or null for the phone's settings menu. Desktop treats null as Account. */
const section = computed<SettingsTab | null>(() =>
  route.query.tab === "connections" || route.query.tab === "preferences" || route.query.tab === "account" ? route.query.tab : null,
);
const tab = computed<SettingsTab>(() => section.value ?? "account");
const sectionLabels: Record<SettingsTab, "Account" | "Preferences" | "Connections"> = {
  account: "Account",
  preferences: "Preferences",
  connections: "Connections",
};
const homeTo = computed(() => (user.value?.workspaceSlug ? workspaceHome(user.value.workspaceSlug) : "/"));
const endpointUrl = computed(() => resolveMcpUrl(String(config.public.siteUrl ?? ""), String(config.public.mcpUrl ?? "")));
const listed = computed(() => connections.value ?? []);
const revokeTarget = computed(() => listed.value.find((connection) => connection.id === revokeId.value) ?? null);
const topBar = computed<AppTopBar>(() => ({
  kind: "settings",
  section: sectionLabels[tab.value],
  email: user.value?.email ?? "",
}));
const drawerOpen = computed({
  get: () => drawer.value?.open ?? false,
  set: (value: boolean) => {
    if (drawer.value) {
      drawer.value.open = value;
    }
  },
});
const revokeOpen = computed({
  get: () => revokeTarget.value !== null,
  set: (value: boolean) => {
    if (!value) {
      revokeId.value = null;
      revokeError.value = "";
    }
  },
});
const reconnectOpen = computed({
  get: () => reconnect.value !== null,
  set: (value: boolean) => {
    if (!value && !issue.isLoading.value) {
      reconnect.value = null;
    }
  },
});
const deleteDescription = computed(() => {
  const projects = summary.value?.projectCount ?? 0;
  const versions = summary.value?.versionCount ?? 0;
  const notes = summary.value?.noteCount ?? 0;
  return `${countPhrase(projects, "project", "projects")}, ${countPhrase(versions, "version", "versions")} and ${countPhrase(notes, "note", "notes")} will be gone for good. Cancel any paid plan first.`;
});
const revokeDescription = computed(() => {
  const label = agentLabel(revokeTarget.value?.kind ?? "grok");
  return `${label} loses access to your projects right away. Notes it already finished stay. To use it again, you'll connect from scratch.`;
});

usePageTopBar(topBar);

const savedName = computed(() => user.value?.name ?? "");

watch(
  savedName,
  (value, previous) => {
    if (!user.value) {
      return;
    }

    if (acknowledgedName.value === value) {
      acknowledgedName.value = null;
    }

    if (nameDraft.value === "" || nameDraft.value === previous) {
      nameDraft.value = value;
    }
  },
  { immediate: true },
);

watch(nameDraft, () => {
  const next = nameDraft.value.trim();

  if (!user.value || next === "" || next === savedName.value || next === acknowledgedName.value) {
    clearNameSaveTimer();
    return;
  }

  scheduleNameSave();
});

onScopeDispose(clearNameSaveTimer);

function countPhrase(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function message(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function setTab(next: SettingsTab): void {
  void router.replace({ query: { ...route.query, tab: next } });
}

/** Phone menu rows push, so Back returns to the menu. */
function openSection(next: SettingsTab): void {
  void router.push({ query: { ...route.query, tab: next } });
}

function blankDrawer(partial: Partial<DrawerState>): DrawerState {
  return {
    open: true,
    purpose: "new",
    phase: "form",
    connectionId: null,
    tokenKind: "claude",
    name: "",
    note: "",
    instructions: null,
    reconnecting: false,
    busy: false,
    error: "",
    ...partial,
  };
}

function fromConnection(connection: ListedConnection, purpose: DrawerPurpose, phase: DrawerPhase): DrawerState {
  return blankDrawer({
    purpose,
    phase,
    connectionId: connection.id,
    tokenKind: connection.kind,
    name: connection.name,
    note: connection.note ?? "",
  });
}

function openNew(): void {
  drawer.value = blankDrawer({});
}

function openEdit(connection: ListedConnection): void {
  drawer.value = fromConnection(connection, "edit", "form");
}

function openInstructions(connection: ListedConnection): void {
  drawer.value = fromConnection(connection, "instructions", "instructions");
}

function openReconnect(connection: ListedConnection): void {
  reconnect.value = {
    id: connection.id,
    name: connection.name,
    kind: connection.kind,
    phase: "confirm",
    instructions: null,
    error: "",
  };
}

function openReconnectResult(current: { id: string; name: string; kind: string }, instructions: string | null): void {
  reconnect.value = null;
  drawer.value = blankDrawer({
    purpose: "reconnect",
    phase: "instructions",
    connectionId: current.id,
    tokenKind: current.kind,
    name: current.name,
    instructions,
    reconnecting: true,
  });
}

async function confirmReconnect(): Promise<void> {
  const current = reconnect.value;

  if (!current || issue.isLoading.value) {
    return;
  }

  if (!usesKey(current.kind)) {
    if (!desktop.value) {
      openReconnectResult(current, null);
      return;
    }

    reconnect.value = { ...current, phase: "ready", error: "" };
    return;
  }

  reconnect.value = { ...current, error: "" };

  try {
    const result = await issue.mutateAsync({
      name: current.name,
      kind: apiKind(current.kind),
      replaces: current.id,
    });

    if (!reconnect.value) {
      return;
    }

    if (!desktop.value) {
      openReconnectResult({ ...reconnect.value, id: result.id }, result.instructions);
      return;
    }

    reconnect.value = {
      ...reconnect.value,
      id: result.id,
      phase: "ready",
      instructions: result.instructions,
      error: "",
    };
  } catch (error) {
    if (reconnect.value) {
      reconnect.value.error = message(error, "Could not reconnect.");
    }
  }
}

async function onContinue(draft: { kind: AgentChoice; name: string; note: string }): Promise<void> {
  if (!drawer.value) {
    return;
  }

  const name = draft.name.trim() || agentLabel(draft.kind);
  drawer.value.tokenKind = draft.kind;
  drawer.value.name = name;
  drawer.value.note = draft.note.trim();
  drawer.value.error = "";

  if (draft.kind !== "codex") {
    drawer.value.purpose = "instructions";
    drawer.value.phase = "instructions";
    drawer.value.instructions = null;
    drawer.value.reconnecting = false;
    return;
  }

  drawer.value.busy = true;

  try {
    const result = await issue.mutateAsync({
      name,
      kind: "chatgpt",
      note: draft.note.trim() || undefined,
    });

    if (!drawer.value) {
      return;
    }

    drawer.value.connectionId = result.id;
    drawer.value.instructions = result.instructions;
    drawer.value.reconnecting = result.reconnecting;
    drawer.value.purpose = "instructions";
    drawer.value.phase = "instructions";
  } catch (error) {
    if (drawer.value) {
      drawer.value.error = message(error, "Could not create the connection.");
    }
  } finally {
    if (drawer.value) {
      drawer.value.busy = false;
    }
  }
}

async function onSave(draft: { name: string; note: string }): Promise<void> {
  if (!drawer.value?.connectionId) {
    return;
  }

  const name = draft.name.trim();

  if (name === "") {
    drawer.value.error = "Name is required.";
    return;
  }

  drawer.value.busy = true;
  drawer.value.error = "";

  try {
    await updateConnection.mutateAsync({
      id: drawer.value.connectionId,
      name,
      note: draft.note.trim() || null,
    });
    drawer.value.open = false;
  } catch (error) {
    if (drawer.value) {
      drawer.value.error = message(error, "Could not save the connection.");
    }
  } finally {
    if (drawer.value) {
      drawer.value.busy = false;
    }
  }
}

function clearNameSaveTimer(): void {
  if (nameSaveTimer === null) {
    return;
  }

  window.clearTimeout(nameSaveTimer);
  nameSaveTimer = null;
}

function scheduleNameSave(): void {
  clearNameSaveTimer();
  nameSaveTimer = window.setTimeout(() => {
    nameSaveTimer = null;
    void saveName();
  }, NAME_SAVE_MS);
}

async function saveName(): Promise<void> {
  clearNameSaveTimer();
  const next = nameDraft.value.trim();

  if (!user.value || next === "" || next === savedName.value || next === acknowledgedName.value) {
    if (user.value && nameDraft.value !== savedName.value && (next === "" || next === savedName.value)) {
      nameDraft.value = savedName.value;
    }

    return;
  }

  if (savingName.value) {
    scheduleNameSave();
    return;
  }

  const request = ++nameSaveRequest;
  savingName.value = true;

  try {
    await updateName.mutateAsync(next);

    if (request !== nameSaveRequest) {
      return;
    }

    acknowledgedName.value = next;

    if (nameDraft.value.trim() === next) {
      showSnackbar("Name saved");
    }
  } catch (error) {
    if (request !== nameSaveRequest || !user.value) {
      return;
    }

    nameDraft.value = savedName.value;
    showSnackbar(message(error, "Could not save your name."), "error");
  } finally {
    if (request === nameSaveRequest) {
      savingName.value = false;
      const latest = nameDraft.value.trim();

      if (latest && latest !== next && latest !== savedName.value && latest !== acknowledgedName.value) {
        scheduleNameSave();
      }
    }
  }
}

async function confirmDelete(): Promise<void> {
  deleteError.value = "";

  try {
    await removeAccount.mutateAsync();
  } catch (error) {
    deleteError.value = message(error, "Could not delete the account.");
  }
}

async function confirmRevoke(): Promise<void> {
  if (!revokeId.value) {
    return;
  }

  revokeError.value = "";

  try {
    await revoke.mutateAsync(revokeId.value);
    revokeId.value = null;
  } catch (error) {
    revokeError.value = message(error, "Could not revoke the connection.");
  }
}

function onFocus(): void {
  const state = drawer.value;

  if (!state?.open || state.phase !== "instructions" || usesKey(state.tokenKind)) {
    return;
  }

  void refreshConnections();
}

onMounted(() => {
  const media = window.matchMedia("(min-width: 768px)");
  const apply = (): void => {
    desktop.value = media.matches;
  };
  apply();
  media.addEventListener("change", apply);
  window.addEventListener("focus", onFocus);
  onScopeDispose(() => {
    media.removeEventListener("change", apply);
    window.removeEventListener("focus", onFocus);
  });
});
</script>

<template>
  <div class="absolute inset-0 flex flex-col overflow-hidden bg-page text-fg">
    <div class="md:hidden">
      <CrumbBar v-if="section" safe parent :title="sectionLabels[section]" :fallback="route.path" />
      <CrumbBar v-else safe title="Settings" :fallback="homeTo" />
    </div>
    <div class="flex-col gap-1 px-4 pt-4 md:flex md:gap-1.5 md:px-8 md:pt-7" :class="section ? 'hidden' : 'flex'">
      <h1 class="truncate text-[24px] leading-tight font-semibold tracking-[-0.02em] md:text-[22px] md:tracking-tight">Settings</h1>
      <p class="truncate text-[13px] text-fg-4 md:hidden">{{ user?.email }}</p>
      <p class="hidden text-[13px] text-fg-3 md:block">Your account, preferences and the agents that can open your projects.</p>
    </div>
    <SettingsMenu
      v-if="!section"
      class="md:hidden"
      :connection-count="listed.length"
      :logging-out="loggingOut"
      @open="openSection"
      @logout="logout()"
    />
    <div class="hidden md:mt-3.5 md:flex md:gap-5 md:border-b md:border-subtle md:px-8" role="tablist">
      <button
        v-for="item in [
          { id: 'account', label: 'Account', count: '' },
          { id: 'preferences', label: 'Preferences', count: '' },
          { id: 'connections', label: 'Connections', count: String(listed.length) },
        ]"
        :key="item.id"
        type="button"
        role="tab"
        class="project-tab flex h-8 items-center justify-start gap-1.5 rounded-none! text-sm font-medium whitespace-nowrap"
        :class="tab === item.id ? 'is-on text-fg' : 'text-fg-4'"
        :aria-selected="tab === item.id"
        @click="setTab(item.id as SettingsTab)"
      >
        {{ item.label }}
        <span v-if="item.count !== '' && item.count !== '0'" class="text-xs text-fg-4">{{ item.count }}</span>
      </button>
    </div>
    <SettingsAccount
      v-if="tab === 'account'"
      :class="section ? undefined : 'max-md:hidden'"
      :name="nameDraft"
      :email="user?.email ?? ''"
      :avatar-url="user?.avatarUrl ?? null"
      :projects-this-month="summary?.projectsThisMonth ?? 0"
      :project-cap="summary?.projectCap ?? 5"
      :agent-count="summary?.agentCount ?? 0"
      :saving="savingName"
      :logging-out="loggingOut"
      @update:name="nameDraft = $event"
      @rename="saveName"
      @logout="logout()"
      @delete="deleteOpen = true"
    />
    <SettingsPreferences v-else-if="tab === 'preferences'" />
    <SettingsConnections
      v-else
      :connections="listed"
      :loading="asyncStatus === 'loading' && connections == null"
      @new="openNew"
      @edit="openEdit"
      @instructions="openInstructions"
      @reconnect="openReconnect"
      @revoke="revokeId = $event.id"
    />
    <ConnectionDrawer
      v-if="drawer"
      v-model:open="drawerOpen"
      :desktop="desktop"
      :purpose="drawer.purpose"
      :phase="drawer.phase"
      :token-kind="drawer.tokenKind"
      :name="drawer.name"
      :note="drawer.note"
      :instructions="drawer.instructions"
      :reconnecting="drawer.reconnecting"
      :busy="drawer.busy"
      :error="drawer.error"
      :endpoint-url="endpointUrl"
      @continue="onContinue"
      @save="onSave"
    />
    <SettingsConfirm
      v-model:open="deleteOpen"
      title="Delete your account?"
      :description="deleteDescription"
      confirm-label="Delete forever"
      phrase="DELETE"
      :desktop="desktop"
      :pending="removeAccount.isLoading.value"
      :error="deleteError"
      @confirm="confirmDelete"
    />
    <SettingsReconnect
      v-if="reconnect"
      v-model:open="reconnectOpen"
      :desktop="desktop"
      :name="reconnect.name"
      :kind="reconnect.kind"
      :phase="reconnect.phase"
      :instructions="reconnect.instructions"
      :endpoint-url="endpointUrl"
      :pending="issue.isLoading.value"
      :error="reconnect.error"
      @confirm="confirmReconnect"
    />
    <SettingsConfirm
      v-model:open="revokeOpen"
      :title="`Revoke ${revokeTarget?.name ?? 'this connection'}?`"
      :description="revokeDescription"
      confirm-label="Revoke"
      :desktop="desktop"
      :pending="revoke.isLoading.value"
      :error="revokeError"
      @confirm="confirmRevoke"
    />
  </div>
</template>
