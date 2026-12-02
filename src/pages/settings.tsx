import { AppearanceSettings } from "../features/appearance/appearance-settings";
import type { AppearanceController } from "../features/appearance/use-appearance";
import { EntityPage } from "./entity-page";
import { OwnerRecoverySettings } from "../features/auth/owner-recovery-settings";

export function SettingsPage({
  appearance,
}: {
  appearance: AppearanceController;
}) {
  return (
    <>
      <AppearanceSettings appearance={appearance} />
      <OwnerRecoverySettings />
      <EntityPage kind="settings" />
    </>
  );
}
