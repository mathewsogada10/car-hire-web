import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Notice } from "../../components/notice";
import { csrf, message, post } from "../../services/api";

function useClearRecoveryFragment() {
  useEffect(() => {
    const url = new URL(location.href);
    const fragment = new URLSearchParams(url.hash.slice(1));
    fragment.delete("reset-password");
    fragment.delete("verify-recovery-email");
    url.hash = fragment.toString();
    history.replaceState(history.state, "", url);
  }, []);
}

export function ConfirmRecoveryEmail({ token }: { token: string }) {
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useClearRecoveryFragment();
  return (
    <div className="overlay login">
      <section className="dialog" aria-labelledby="verify-email-heading">
        <h1 id="verify-email-heading">Verify recovery email</h1>
        <p>
          Confirm this address for your owner profile. Only verified recovery
          addresses receive password reset links.
        </p>
        <Notice error={error} />
        {status ? (
          <p role="status">{status}</p>
        ) : (
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await csrf();
                const result = await post<{ message: string }>(
                  "/auth/recovery-email/confirm",
                  { token },
                );
                setStatus(result.message);
              } catch (e) {
                setError(message(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Verifying..." : "Confirm recovery email"}
          </button>
        )}
        <button
          className="quiet"
          disabled={busy}
          onClick={() => location.assign(location.pathname + location.search)}
        >
          Continue to app
        </button>
      </section>
    </div>
  );
}

export function RequestPasswordReset({
  username: initialUsername,
  onBack,
}: {
  username: string;
  onBack: () => void;
}) {
  const [username, setUsername] = useState(initialUsername);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await csrf();
      const result = await post<{ message: string }>(
        "/auth/password-reset/request",
        { username },
      );
      setStatus(result.message);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="overlay login">
      <form className="dialog" onSubmit={submit}>
        <h1>Forgot password?</h1>
        <p>
          A reset link will be sent to the recovery email configured by your
          server administrator. This will not delete business data.
        </p>
        <label>
          Username
          <input
            autoFocus
            autoComplete="username"
            required
            maxLength={128}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <Notice error={error} />
        {status && <p role="status">{status}</p>}
        <button disabled={busy}>
          {busy ? "Sending..." : "Send reset link"}
        </button>
        <button
          className="quiet"
          type="button"
          disabled={busy}
          onClick={onBack}
        >
          Back to sign in
        </button>
      </form>
    </div>
  );
}

export function ResetPassword({
  token,
  onDone,
}: {
  token: string;
  onDone: () => void;
}) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useClearRecoveryFragment();
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }
    if (
      password.length < 12 ||
      new TextEncoder().encode(password).length > 72
    ) {
      setError(
        "Password must contain at least 12 characters and at most 72 UTF-8 bytes.",
      );
      return;
    }
    setBusy(true);
    try {
      await csrf();
      const result = await post<{ message: string }>(
        "/auth/password-reset/confirm",
        { token, password },
      );
      setPassword("");
      setConfirmation("");
      setStatus(result.message);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="overlay login">
      <form className="dialog" onSubmit={submit}>
        <h1>Reset password</h1>
        {status ? (
          <p role="status">{status}</p>
        ) : (
          <>
            <p>
              Choose a password with at least 12 characters. Reset links expire
              after 15 minutes and can be used once.
            </p>
            <label>
              New password
              <input
                autoFocus
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                required
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
              />
            </label>
            <Notice error={error} />
            <button disabled={busy}>
              {busy ? "Updating..." : "Update password"}
            </button>
          </>
        )}
        <button
          className="quiet"
          type="button"
          disabled={busy}
          onClick={onDone}
        >
          Back to sign in
        </button>
      </form>
    </div>
  );
}
