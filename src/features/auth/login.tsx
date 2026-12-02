import { Notice } from "../../components/notice";
import { useLogin } from "./use-login";
import { useState } from "react";
import { RequestPasswordReset } from "./password-recovery";

export function Login({
  done,
}: {
  done: (recoverySetupRequired: boolean) => void;
}) {
  const { username, setUsername, password, setPassword, error, busy, submit } =
    useLogin(done);
  const [recovering, setRecovering] = useState(false);
  if (recovering)
    return (
      <RequestPasswordReset
        username={username}
        onBack={() => setRecovering(false)}
      />
    );
  return (
    <div className="overlay login">
      <form className="dialog" onSubmit={submit}>
        <div className="brand-mark">CH</div>
        <p className="eyebrow">CAR HIRE MANAGEMENT</p>
        <h1>Welcome back.</h1>
        <p className="muted">Sign in to your private owner workspace.</p>
        <label>
          Username
          <input
            autoFocus
            autoComplete="username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <Notice error={error} />
        <button disabled={busy}>
          {busy ? "Signing in..." : "Sign in securely"}
        </button>
        <button
          type="button"
          className="quiet"
          disabled={busy}
          onClick={() => {
            setPassword("");
            setRecovering(true);
          }}
        >
          Forgot password?
        </button>
      </form>
    </div>
  );
}
