"use client";

import { useActionState } from "react";
import { Button, ButtonLink, Field, inputClass, Notice } from "@/components/ui";
import { AVATAR_EMOJI, AVATARS, DAILY_MINUTES, SESSION_MINUTES, type ChildSettings } from "@/lib/child-settings";
import { AGE_BANDS } from "@/lib/content/schema";
import { saveChild, type ChildFormState } from "../actions";

export const NEW_CHILD: ChildSettings = {
  nickname: "",
  avatar: "fox",
  ageBand: "5-6",
  storyLanguage: "en",
  sessionMinutes: SESSION_MINUTES.default,
  dailyMinutes: DAILY_MINUTES.default,
  narrationEnabled: true,
  voiceInputEnabled: false,
  continuityEnabled: false,
};

const SESSION_OPTIONS = [5, 10, 15, 20];
const DAILY_OPTIONS = [10, 20, 30, 45, 60];

function Chips<T extends string>({
  name,
  legend,
  options,
  value,
  big = false,
}: {
  name: string;
  legend: string;
  options: readonly { value: T; label: string; title?: string }[];
  value: T;
  big?: boolean;
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} title={option.title} className="cursor-pointer">
            <input type="radio" name={name} value={option.value} defaultChecked={option.value === value} className="peer sr-only" />
            <span
              className={`block rounded-full border border-line bg-white px-4 py-2 font-semibold peer-checked:border-moss peer-checked:bg-moss-soft peer-checked:text-moss-dark peer-focus-visible:outline-2 peer-focus-visible:outline-moss ${big ? "text-2xl" : "text-sm"}`}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Toggle({ name, title, children, defaultChecked }: { name: string; title: string; children: React.ReactNode; defaultChecked: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-white p-4">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-1 h-5 w-5 accent-moss" />
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm text-ink-soft">{children}</span>
      </span>
    </label>
  );
}

export function ChildForm({ childId, initial }: { childId: string | null; initial: ChildSettings }) {
  const [state, action, pending] = useActionState<ChildFormState, FormData>(saveChild.bind(null, childId), {});

  return (
    <form action={action} className="space-y-6">
      {state.message ? <Notice tone="error">{state.message}</Notice> : null}

      <Field label="Nickname" hint="A nickname is enough. Please do not use a full name." error={state.errors?.nickname}>
        <input className={inputClass} name="nickname" defaultValue={initial.nickname} maxLength={24} required />
      </Field>

      <Chips
        name="avatar"
        legend="Picture"
        big
        value={initial.avatar}
        options={AVATARS.map((avatar) => ({ value: avatar, label: AVATAR_EMOJI[avatar], title: avatar }))}
      />
      <Chips
        name="ageBand"
        legend="Age band"
        value={initial.ageBand}
        options={AGE_BANDS.map((band) => ({ value: band, label: `${band} years` }))}
      />
      <Chips
        name="storyLanguage"
        legend="Story language"
        value={initial.storyLanguage}
        options={[
          { value: "en", label: "English" },
          { value: "de", label: "Deutsch" },
        ]}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="One session ends after" hint="The story finishes its current scene first." error={state.errors?.sessionMinutes}>
          <select className={inputClass} name="sessionMinutes" defaultValue={initial.sessionMinutes}>
            {SESSION_OPTIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} minutes
              </option>
            ))}
          </select>
        </Field>
        <Field label="Story time per day" hint="After this, no new story starts until tomorrow." error={state.errors?.dailyMinutes}>
          <select className={inputClass} name="dailyMinutes" defaultValue={initial.dailyMinutes}>
            {DAILY_OPTIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} minutes
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="space-y-3">
        <Toggle name="narrationEnabled" title="Read the story aloud" defaultChecked={initial.narrationEnabled}>
          Uses the speech voice built into your browser. The text is always shown as well.
        </Toggle>
        <Toggle name="voiceInputEnabled" title="Allow spoken answers (off by default)" defaultChecked={initial.voiceInputEnabled}>
          Uses your browser&apos;s speech recognition. In Chrome and Edge the audio goes to the browser vendor&apos;s speech
          service to be turned into text. Storyturn receives only the recognised words, uses them once to pick a story
          choice, and stores neither audio nor text. Picture buttons always work without a microphone.
        </Toggle>
        <Toggle name="continuityEnabled" title="Let a story remember one choice (off by default)" defaultChecked={initial.continuityEnabled}>
          For example the colour of the kite&apos;s ribbon, so the story can mention it next time. Only fictional story
          choices are kept, and you can delete them at any time.
        </Toggle>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : childId ? "Save settings" : "Create profile"}
        </Button>
        <ButtonLink href={childId ? `/dashboard/children/${childId}` : "/dashboard"} variant="ghost">
          Cancel
        </ButtonLink>
      </div>
    </form>
  );
}
