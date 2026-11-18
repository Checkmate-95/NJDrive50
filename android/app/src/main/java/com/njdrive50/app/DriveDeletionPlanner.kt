package com.njdrive50.app

/** A read-only deletion plan. Unknown ownership is never reassigned or erased. */
internal object DriveDeletionPlanner {
    // A separate, manually reviewed deletion proof; never recording runtime.
    data class ReviewedOwnership(
        val ownerUserId: String,
        val sessionStartedAtMs: Long,
        val finalizedStartedAtMs: Long
    )

    data class Record(
        val driveId: String,
        val runtime: DriveRuntimeRead,
        val sessionStartedAtMs: Long? = null,
        val finalizedStartedAtMs: Long? = null,
        val sessionStatus: String? = null,
        val reviewedOwnership: ReviewedOwnership? = null
    )

    /** Validate the entire snapshot before the caller performs any deletion. */
    fun ownedIds(
        userId: String,
        records: List<Record>,
        requireKnownOwners: Boolean
    ): List<String> {
        if (userId.isBlank()) {
            throw DriveOwnership.AccessException("AUTH_REQUIRED", "Sign in before deleting drive data.")
        }
        val owned = mutableListOf<String>()
        for (record in records) {
            val state = when (val read = record.runtime) {
                is DriveRuntimeRead.Unavailable -> throw DriveOwnership.AccessException(
                    "RUNTIME_UNAVAILABLE", "Drive metadata could not be read. Try deletion again."
                )
                DriveRuntimeRead.Missing -> {
                    if (!requireKnownOwners) continue
                    val review = record.reviewedOwnership ?: ownershipReviewRequired()
                    // Both original timestamps must match. Legacy session/finalized starts
                    // can differ; neither is rewritten or used to invent timing evidence.
                    if (review.ownerUserId.isBlank() ||
                        review.sessionStartedAtMs <= 0L || review.finalizedStartedAtMs <= 0L ||
                        record.sessionStartedAtMs != review.sessionStartedAtMs ||
                        record.finalizedStartedAtMs != review.finalizedStartedAtMs ||
                        record.sessionStatus != "FINALIZED"
                    ) ownershipReviewRequired()
                    if (review.ownerUserId == userId) owned.add(record.driveId)
                    continue
                }
                is DriveRuntimeRead.Corrupt -> {
                    if (requireKnownOwners) ownershipReviewRequired()
                    continue
                }
                is DriveRuntimeRead.Valid -> read.state
            }
            if (state.driveId != record.driveId || state.ownerUserId.isNullOrBlank()) {
                if (requireKnownOwners) ownershipReviewRequired()
                continue
            }
            if (record.reviewedOwnership != null &&
                record.reviewedOwnership.ownerUserId != state.ownerUserId
            ) ownershipReviewRequired()
            // A valid different owner is not a deletion candidate.
            if (state.ownerUserId != userId) continue
            DriveOwnership.requireOwnedRuntime(
                record.driveId,
                userId,
                record.runtime,
                record.sessionStartedAtMs ?: record.finalizedStartedAtMs
            )
            if (record.finalizedStartedAtMs != null && record.finalizedStartedAtMs != state.startedAtMs) {
                throw DriveOwnership.AccessException(
                    "RUNTIME_INVALID", "Saved ownership does not match this drive."
                )
            }
            if (record.sessionStatus == "ACTIVE" || record.sessionStatus == "STOPPING") {
                throw DriveOwnership.AccessException(
                    "DRIVE_STILL_ACTIVE", "Stop your unfinished drive before deleting data."
                )
            }
            owned.add(record.driveId)
        }
        return owned.distinct()
    }

    private fun ownershipReviewRequired(): Nothing {
        // No account or drive identifiers are exposed in the error.
        throw DriveOwnership.AccessException(
            "OWNER_UNKNOWN",
            "Some saved drive records have missing or invalid ownership information. " +
                "No drive data was deleted by this request. Contact support@njdrive50.com for review."
        )
    }
}
