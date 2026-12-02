import { useEffect, useState } from "react";
import { api, message } from "../services/api";

function currentView() {
  const view = new URLSearchParams(location.search).get("view");
  return view === "reports" ? "dashboard" : (view ?? "dashboard");
}

export function useWorkspace() {
  const [view, setView] = useState(currentView);
  const [authenticated, setAuthenticated] = useState(false);
  const [recoverySetupRequired, setRecoverySetupRequired] = useState(false);
  const [opened, setOpened] = useState(false);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    api<{ recoverySetupRequired?: boolean }>("/auth/me")
      .then((owner) => {
        setRecoverySetupRequired(owner.recoverySetupRequired === true);
        setAuthenticated(true);
        setOpened(true);
      })
      .catch((e) => {
        if (!(e instanceof Error && e.message.includes("Session expired")))
          setError(message(e));
      })
      .finally(() => setChecked(true));
    const expired = () => setAuthenticated(false);
    const pop = () => setView(currentView());
    window.addEventListener("session-expired", expired);
    window.addEventListener("popstate", pop);
    return () => {
      window.removeEventListener("session-expired", expired);
      window.removeEventListener("popstate", pop);
    };
  }, []);
  function navigate(next: string) {
    history.pushState(null, "", `?view=${next}`);
    setView(next);
  }

  return {
    view,
    navigate,
    authenticated,
    setAuthenticated,
    recoverySetupRequired,
    setRecoverySetupRequired,
    opened,
    setOpened,
    checked,
    error,
    setError,
  };
}
