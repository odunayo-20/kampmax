"use client";

// ============================================================
// ADMIN TWO-FACTOR PANELS
//
// The steps after the password on /admin/login:
//   - MfaSetupPanel: first sign-in only. Scan the QR code (or type the key)
//     into an authenticator app, then enter the first code to switch it on.
//   - MfaCodePanel: every later sign-in. Authenticator code, or a backup code.
//   - BackupCodesPanel: shown once, right after set-up.
// The secret is drawn into the QR code in the browser and is never stored here.
// ============================================================

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { QrImage } from "@/components/events/QrImage";

const buttonClass =
  "inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-kampmax-blue px-4 text-sm font-semibold text-white transition-colors hover:bg-kampmax-blue-dark disabled:cursor-not-allowed disabled:opacity-60";
const linkButtonClass =
  "text-xs font-medium text-kampmax-blue hover:underline disabled:opacity-60";

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-md border border-kampmax-error/20 bg-kampmax-error/5 px-3 py-2 text-xs font-medium text-kampmax-error"
    >
      {message}
    </p>
  );
}

interface CodeFormProps {
  inputId: string;
  label: string;
  hint?: string;
  submitLabel: string;
  submitting: boolean;
  error: string | null;
  onSubmit: (code: string) => void;
  onBack: () => void;
  /** Lets the operator type a backup code instead of a 6-digit code. */
  allowBackupCode?: boolean;
}

function CodeForm({
  inputId,
  label,
  hint,
  submitLabel,
  submitting,
  error,
  onSubmit,
  onBack,
  allowBackupCode = false,
}: CodeFormProps) {
  const [code, setCode] = useState("");
  const [useBackup, setUseBackup] = useState(false);
  const ready = useBackup ? code.trim().length >= 10 : /^\d{6}$/.test(code);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !submitting) onSubmit(code);
      }}
      className="space-y-4"
      noValidate
    >
      <div className="space-y-1.5">
        <Label htmlFor={inputId} required>
          {useBackup ? "Backup code" : label}
        </Label>
        <Input
          id={inputId}
          // One-time codes: let the phone offer the code, never save it.
          autoComplete="one-time-code"
          inputMode={useBackup ? "text" : "numeric"}
          maxLength={useBackup ? 12 : 6}
          placeholder={useBackup ? "xxxxx-xxxxx" : "123456"}
          value={code}
          onChange={(e) =>
            setCode(
              useBackup ? e.target.value : e.target.value.replace(/\D/g, "")
            )
          }
          className="font-mono tracking-widest"
          autoFocus
          required
        />
        {hint && !useBackup && (
          <p className="text-[11px] text-kampmax-text-secondary">{hint}</p>
        )}
      </div>

      <ErrorNote message={error} />

      <button type="submit" disabled={!ready || submitting} className={buttonClass}>
        {submitting ? "Checking…" : submitLabel}
      </button>

      <div className="flex items-center justify-between">
        <button type="button" onClick={onBack} className={linkButtonClass}>
          Use a different account
        </button>
        {allowBackupCode && (
          <button
            type="button"
            onClick={() => {
              setUseBackup((v) => !v);
              setCode("");
            }}
            className={linkButtonClass}
          >
            {useBackup ? "Use authenticator code" : "Use a backup code"}
          </button>
        )}
      </div>
    </form>
  );
}

interface MfaSetupPanelProps {
  secret: string;
  otpauthUrl: string;
  submitting: boolean;
  error: string | null;
  onSubmit: (code: string) => void;
  onBack: () => void;
}

export function MfaSetupPanel({
  secret,
  otpauthUrl,
  submitting,
  error,
  onSubmit,
  onBack,
}: MfaSetupPanelProps) {
  // Groups of four are easier to type into an app.
  const grouped = secret.match(/.{1,4}/g)?.join(" ") ?? secret;
  return (
    <div className="space-y-5">
      <ol className="list-decimal space-y-1 pl-4 text-xs text-kampmax-text-secondary">
        <li>
          Open an authenticator app (Google Authenticator, Microsoft
          Authenticator, 1Password, Authy).
        </li>
        <li>Scan this code, or choose “enter a key” and type the key below.</li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>

      <div className="flex flex-col items-center gap-3 rounded-lg border border-kampmax-border bg-white p-4">
        <QrImage value={otpauthUrl} size={176} />
        <div className="text-center">
          <p className="text-[11px] text-kampmax-text-secondary">Setup key</p>
          <p className="select-all break-all font-mono text-xs font-semibold tracking-wider text-kampmax-text">
            {grouped}
          </p>
        </div>
      </div>

      <CodeForm
        inputId="admin-mfa-setup-code"
        label="Code from the app"
        submitLabel="Turn on and sign in"
        submitting={submitting}
        error={error}
        onSubmit={onSubmit}
        onBack={onBack}
      />
    </div>
  );
}

interface MfaCodePanelProps {
  submitting: boolean;
  error: string | null;
  onSubmit: (code: string) => void;
  onBack: () => void;
}

export function MfaCodePanel({
  submitting,
  error,
  onSubmit,
  onBack,
}: MfaCodePanelProps) {
  return (
    <CodeForm
      inputId="admin-mfa-code"
      label="Authenticator code"
      hint="The 6-digit code from your authenticator app."
      submitLabel="Verify and sign in"
      submitting={submitting}
      error={error}
      onSubmit={onSubmit}
      onBack={onBack}
      allowBackupCode
    />
  );
}

export function BackupCodesPanel({
  codes,
  onDone,
}: {
  codes: string[];
  onDone: () => void;
}) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = codes.join("\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function download() {
    const url = URL.createObjectURL(
      new Blob(
        [`Kampmax admin backup codes\nEach code works once.\n\n${text}\n`],
        { type: "text/plain" }
      )
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "kampmax-admin-backup-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-kampmax-text-secondary">
        If you lose your phone, each of these signs you in once instead of an
        authenticator code. They are shown only now. Store them somewhere safe,
        such as a password manager.
      </p>

      <ul
        aria-label="Backup codes"
        className="grid grid-cols-2 gap-2 rounded-lg border border-kampmax-border bg-white p-3 font-mono text-sm tracking-wider text-kampmax-text"
      >
        {codes.map((code) => (
          <li key={code} className="select-all text-center">
            {code}
          </li>
        ))}
      </ul>

      <div className="flex gap-4">
        <button type="button" onClick={copy} className={linkButtonClass}>
          {copied ? "Copied" : "Copy all"}
        </button>
        <button type="button" onClick={download} className={linkButtonClass}>
          Download as text file
        </button>
      </div>

      <label className="flex items-start gap-2 text-xs text-kampmax-text">
        <input
          type="checkbox"
          checked={saved}
          onChange={(e) => setSaved(e.target.checked)}
          className="mt-0.5"
        />
        I have stored these codes somewhere safe.
      </label>

      <button type="button" disabled={!saved} onClick={onDone} className={buttonClass}>
        Continue to the console
      </button>
    </div>
  );
}
