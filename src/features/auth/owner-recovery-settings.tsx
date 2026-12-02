import { useEffect, useState } from "react";
import { Notice } from "../../components/notice";
import { api, message, post } from "../../services/api";

interface OwnerProfile {
  username: string;
  recoveryEmail: string | null;
  pendingRecoveryEmail: string | null;
  senderEmail: string;
  emailDeliveryConfigured: boolean;
}

export function OwnerRecoverySettings() {
  const [profile, setProfile] = useState<OwnerProfile>();
  const [email, setEmail] = useState("");
  const [sender, setSender] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<OwnerProfile>("/auth/profile")
      .then((value) => {
        setProfile(value);
        setEmail(value.pendingRecoveryEmail ?? value.recoveryEmail ?? "");
        setSender(value.senderEmail ?? "");
      })
      .catch((e) => setError(message(e)));
  }, []);
  async function save(kind: "sender" | "recovery-email") {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const result = await post<{ message: string }>(`/auth/profile/${kind}`, {
        email: kind === "sender" ? sender : email,
        password,
      });
      setStatus(result.message);
      setProfile(await api<OwnerProfile>("/auth/profile"));
    } catch (e) {
      setError(message(e));
    } finally {
      setPassword("");
      setBusy(false);
    }
  }
  return (
    <section className="panel" aria-labelledby="owner-recovery-heading">
      <h2 id="owner-recovery-heading">Owner profile &amp; recovery</h2>
      <p>
        Set up your personal recovery email for this owner account. We send
        reset links, never passwords. Changing an address requires your current
        password.
      </p>
      {profile && (
        <>
          <p>Owner: {profile.username}</p>
          <p>
            {profile.recoveryEmail
              ? `Verified recovery email: ${profile.recoveryEmail}`
              : "No verified recovery email. Complete setup before you forget your password."}
          </p>
          {profile.pendingRecoveryEmail && (
            <p>Awaiting verification: {profile.pendingRecoveryEmail}</p>
          )}
          {!profile.emailDeliveryConfigured && (
            <p>
              Email delivery needs server configuration. The administrator must
              configure SMTP credentials and the web app URL. You can save the
              sender address now.
            </p>
          )}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void save("recovery-email");
            }}
          >
            <label>
              Recovery email
              <input
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
              />
            </label>
            <label>
              Outgoing sender email
              <input
                type="email"
                maxLength={254}
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                disabled={busy}
              />
            </label>
            <p className="muted">
              The sender is separate from your recovery inbox and must be
              authorized by your SMTP provider. For Gmail, the administrator
              configures the sender account's app password securely on the
              server.
            </p>
            <label>
              Current password for account changes
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
              />
            </label>
            <div className="actions">
              <button
                type="button"
                className="quiet"
                disabled={busy || !password || !sender}
                onClick={() => void save("sender")}
              >
                Save sender address
              </button>
              <button disabled={busy || !password}>
                {busy ? "Saving..." : "Verify recovery email"}
              </button>
            </div>
          </form>
        </>
      )}
      <Notice error={error} />
      {status && <p role="status">{status}</p>}
    </section>
  );
}
