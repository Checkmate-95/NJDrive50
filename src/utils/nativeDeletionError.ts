// Messages for native deletion failures; never expose raw native diagnostics.
export function nativeDeletionErrorMessage(code: string, account: boolean): string {
  switch (code) {
    case "OWNER_UNKNOWN":
    case "OWNER_MISMATCH":
    case "RUNTIME_INVALID":
      return "Deletion stopped because saved drive ownership could not be verified. Contact support@njdrive50.com for help. Retrying will not resolve an ownership issue.";
    case "DRIVE_STILL_ACTIVE":
      return account
        ? "Please stop your unfinished drive before deleting your account."
        : "Please stop your unfinished drive before deleting this data.";
    case "AUTH_REQUIRED":
    case "ACCOUNT_CONTEXT_CHANGED":
      return "Your signed-in account could not be confirmed. Sign in again before requesting deletion.";
    case "RUNTIME_UNAVAILABLE":
      return "Saved drive information could not be read. Close and reopen NJDrive50, then try again. If this continues, contact support@njdrive50.com.";
    default:
      return "Local deletion was not fully confirmed. Some local data may already be removed. Retry to finish. If this continues, contact support@njdrive50.com.";
  }
}
