"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { childSettingsSchema } from "@/lib/child-settings";
import { destroyAuthSession, requireCaregiver } from "@/server/auth/session";
import { ChildLimitError, createChild, deleteChild, updateChild } from "@/server/children";
import { getPlayDeps } from "@/server/deps";
import { PlayError, startSession } from "@/server/play";
import { deleteAccount, deleteChildActivity } from "@/server/privacy";

export type ChildFormState = { message?: string; errors?: Record<string, string> };

/** Creates a profile (`childId` null) or saves the settings of an existing one. */
export async function saveChild(childId: string | null, _previous: ChildFormState, formData: FormData): Promise<ChildFormState> {
  const caregiver = await requireCaregiver();
  const parsed = childSettingsSchema.safeParse({
    nickname: formData.get("nickname"),
    avatar: formData.get("avatar"),
    ageBand: formData.get("ageBand"),
    storyLanguage: formData.get("storyLanguage"),
    sessionMinutes: formData.get("sessionMinutes"),
    dailyMinutes: formData.get("dailyMinutes"),
    narrationEnabled: formData.get("narrationEnabled") === "on",
    voiceInputEnabled: formData.get("voiceInputEnabled") === "on",
    continuityEnabled: formData.get("continuityEnabled") === "on",
  });
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { errors, message: "Please check the marked fields." };
  }

  const db = getDb();
  let id = childId;
  if (id) {
    if (!(await updateChild(db, caregiver.id, id, parsed.data))) return { message: "This profile no longer exists." };
  } else {
    try {
      id = (await createChild(db, caregiver.id, parsed.data)).id;
    } catch (error) {
      if (error instanceof ChildLimitError) return { message: error.message };
      throw error;
    }
  }
  redirect(`/dashboard/children/${id}`);
}

export async function removeChild(childId: string): Promise<void> {
  const caregiver = await requireCaregiver();
  await deleteChild(getDb(), caregiver.id, childId);
  redirect("/dashboard");
}

export async function clearChildActivity(childId: string): Promise<void> {
  const caregiver = await requireCaregiver();
  await deleteChildActivity(getDb(), caregiver.id, childId);
  redirect(`/dashboard/children/${childId}?cleared=1`);
}

export type DeleteAccountState = { message?: string };

export async function removeAccount(_previous: DeleteAccountState, formData: FormData): Promise<DeleteAccountState> {
  const caregiver = await requireCaregiver();
  if (String(formData.get("confirm") ?? "").trim().toLowerCase() !== caregiver.email) {
    return { message: "Type your email address exactly to confirm." };
  }
  await deleteAccount(getDb(), caregiver.id);
  await destroyAuthSession();
  redirect("/?deleted=1");
}

export async function startStory(childId: string, storyId: string): Promise<void> {
  const caregiver = await requireCaregiver();
  let sessionId: string;
  try {
    sessionId = (await startSession(await getPlayDeps(), { caregiverId: caregiver.id, childId, storyId })).sessionId;
  } catch (error) {
    if (error instanceof PlayError) redirect(`/play/${childId}?blocked=${error.code}`);
    throw error;
  }
  redirect(`/play/session/${sessionId}`);
}
