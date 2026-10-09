package com.njdrive50.app

import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class DriveRuntimeStoreTest {

    private fun state(): DriveRuntimeState {
        return DriveRuntimeState(
            driveId = "test-drive",
            startedAtMs = 1_000L,
            lastHeartbeatAtMs = 4_500L,
            pausedAtMs = 4_000L,
            completedPauses = listOf(
                DrivePauseInterval(2_000L, 2_500L)
            ),
            ownerUserId = "test-user"
        )
    }

    private fun validState(
        store: DriveRuntimeStore,
        driveId: String
    ): DriveRuntimeState {
        val result = store.readSafely(driveId)
        assertTrue(result is DriveRuntimeRead.Valid)
        return (result as DriveRuntimeRead.Valid).state
    }

    @Test
    fun roundTripPreservesAllFieldsAndNulls() {
        val preferences = MemoryPreferences()
        val store = DriveRuntimeStore(preferences)
        val paused = state()

        store.save(paused)
        assertEquals(paused, validState(store, paused.driveId))

        val updated = paused.copy(
            pausedAtMs = null,
            lastHeartbeatAtMs = 9_000L
        )

        store.save(updated)
        assertEquals(updated, validState(store, updated.driveId))
        assertEquals(listOf("test-drive"), store.listDriveIds())

        val running = updated.copy(
            driveId = "second-drive",
            ownerUserId = null
        )

        store.save(running)
        assertEquals(running, validState(store, running.driveId))
    }

    @Test
    fun missingInvalidIdAndUnavailableHaveExplicitOutcomes() {
        val preferences = MemoryPreferences()
        val store = DriveRuntimeStore(preferences)

        assertSame(
            DriveRuntimeRead.Missing,
            store.readSafely("missing-drive")
        )
        assertTrue(
            store.readSafely(" ") is DriveRuntimeRead.Corrupt
        )

        preferences.failReads = true

        assertTrue(
            store.readSafely("test-drive") is
                DriveRuntimeRead.Unavailable
        )
    }

    @Test
    fun corruptRecordsAreReportedAndRemainUntouched() {
        val preferences = MemoryPreferences()
        val store = DriveRuntimeStore(preferences)
        store.save(state())

        val key = "drive:test-drive"
        val original = preferences.getString(key, null)!!

        val overlappingPauses = JSONArray()
            .put(
                JSONObject()
                    .put("startedAtMs", 2_000L)
                    .put("endedAtMs", 3_000L)
            )
            .put(
                JSONObject()
                    .put("startedAtMs", 2_500L)
                    .put("endedAtMs", 3_500L)
            )

        val missingPauseEnd = JSONArray().put(
            JSONObject().put("startedAtMs", 2_000L)
        )

        val invalidRecords = listOf(
            "{broken",
            original.replace("}", ""),
            JSONObject(original)
                .put("formatVersion", 999)
                .toString(),
            JSONObject(original)
                .put("driveId", "different-drive")
                .toString(),
            JSONObject(original).apply {
                remove("pausedAtMs")
            }.toString(),
            JSONObject(original)
                .put("pausedAtMs", "not-a-time")
                .toString(),
            JSONObject(original)
                .put("completedPauses", "not-an-array")
                .toString(),
            JSONObject(original)
                .put("completedPauses", overlappingPauses)
                .toString(),
            JSONObject(original)
                .put("completedPauses", missingPauseEnd)
                .toString(),
            JSONObject(original)
                .put("lastHeartbeatAtMs", 10L)
                .toString()
        )

        for (record in invalidRecords) {
            preferences.edit().putString(key, record).commit()

            val result = store.readSafely("test-drive")
            assertTrue(result is DriveRuntimeRead.Corrupt)

            val reason = (result as DriveRuntimeRead.Corrupt).reason
            assertFalse(reason.contains("test-user"))
            assertFalse(reason.contains("test-drive"))
            assertEquals(
                record,
                preferences.getString(key, null)
            )
        }

        preferences.edit().putInt(key, 123).commit()

        assertTrue(
            store.readSafely("test-drive") is
                DriveRuntimeRead.Corrupt
        )
        assertEquals(123, preferences.getInt(key, 0))
    }

    @Test
    fun heartbeatIsNormalizedToTheLatestStateTime() {
        val store = DriveRuntimeStore(MemoryPreferences())

        store.save(state().copy(lastHeartbeatAtMs = 500L))

        assertEquals(
            4_000L,
            validState(store, "test-drive").lastHeartbeatAtMs
        )

        store.save(
            state().copy(
                pausedAtMs = null,
                completedPauses = emptyList(),
                lastHeartbeatAtMs = 500L
            )
        )

        assertEquals(
            1_000L,
            validState(store, "test-drive").lastHeartbeatAtMs
        )

        store.save(
            state().copy(
                pausedAtMs = null,
                lastHeartbeatAtMs = 500L
            )
        )

        assertEquals(
            2_500L,
            validState(store, "test-drive").lastHeartbeatAtMs
        )
    }

    @Test
    fun invalidStatesCannotBeSaved() {
        val store = DriveRuntimeStore(MemoryPreferences())

        val invalidStates = listOf(
            state().copy(driveId = ""),
            state().copy(startedAtMs = 0L),
            state().copy(ownerUserId = " "),
            state().copy(
                completedPauses = listOf(
                    DrivePauseInterval(500L, 800L)
                )
            ),
            state().copy(
                completedPauses = listOf(
                    DrivePauseInterval(2_000L, 1_900L)
                )
            ),
            state().copy(
                completedPauses = listOf(
                    DrivePauseInterval(2_000L, 3_000L),
                    DrivePauseInterval(2_500L, 3_500L)
                )
            ),
            state().copy(pausedAtMs = 2_400L)
        )

        for (invalid in invalidStates) {
            assertThrows(IllegalArgumentException::class.java) {
                store.save(invalid)
            }
        }
    }

    @Test
    fun listingAndDeletionIncludeCorruptRecords() {
        val preferences = MemoryPreferences()
        val store = DriveRuntimeStore(preferences)

        store.save(state())
        preferences.edit()
            .putString("drive:corrupt-drive", "{broken")
            .putString("unrelated-key", "value")
            .commit()

        assertEquals(
            listOf("corrupt-drive", "test-drive"),
            store.listDriveIds()
        )

        store.delete("corrupt-drive")

        assertEquals(
            listOf("test-drive"),
            store.listDriveIds()
        )
        assertSame(
            DriveRuntimeRead.Missing,
            store.readSafely("corrupt-drive")
        )

        assertThrows(IllegalArgumentException::class.java) {
            store.delete("")
        }

        store.deleteAll()

        assertTrue(store.listDriveIds().isEmpty())
        assertSame(
            DriveRuntimeRead.Missing,
            store.readSafely("test-drive")
        )
    }

    @Test
    fun failedCommitsAreReportedToTheCaller() {
        val preferences = MemoryPreferences()
        val store = DriveRuntimeStore(preferences)

        store.save(state())
        preferences.failCommits = true

        assertThrows(IllegalStateException::class.java) {
            store.save(state())
        }
        assertThrows(IllegalStateException::class.java) {
            store.delete("test-drive")
        }
        assertThrows(IllegalStateException::class.java) {
            store.deleteAll()
        }
    }

    @Test
    fun longPauseHistoryRoundTripsWithoutDiscardingIntervals() {
        val store = DriveRuntimeStore(MemoryPreferences())

        val pauses = List(2_000) { index ->
            val start = 2_000L + index * 20L
            DrivePauseInterval(start, start + 10L)
        }

        val expected = state().copy(
            lastHeartbeatAtMs = pauses.last().endedAtMs,
            pausedAtMs = null,
            completedPauses = pauses
        )

        store.save(expected)

        assertEquals(
            expected,
            validState(store, expected.driveId)
        )
    }

    /**
     * In-memory fake for testing storage behavior.
     * It does not simulate disk durability or process death.
     */
    private class MemoryPreferences : SharedPreferences {

        private val values = mutableMapOf<String, Any>()

        var failReads = false
        var failCommits = false

        override fun getAll(): MutableMap<String, *> {
            return values.toMutableMap()
        }

        override fun getString(
            key: String?,
            defValue: String?
        ): String? {
            if (failReads) {
                throw IllegalStateException("Simulated read failure.")
            }

            val value = values[key] ?: return defValue
            return value as String
        }

        @Suppress("UNCHECKED_CAST")
        override fun getStringSet(
            key: String?,
            defValues: MutableSet<String>?
        ): MutableSet<String>? {
            val value = values[key] ?: return defValues?.toMutableSet()
            return (value as Set<String>).toMutableSet()
        }

        override fun getInt(key: String?, defValue: Int): Int {
            return values[key]?.let { it as Int } ?: defValue
        }

        override fun getLong(key: String?, defValue: Long): Long {
            return values[key]?.let { it as Long } ?: defValue
        }

        override fun getFloat(key: String?, defValue: Float): Float {
            return values[key]?.let { it as Float } ?: defValue
        }

        override fun getBoolean(
            key: String?,
            defValue: Boolean
        ): Boolean {
            return values[key]?.let { it as Boolean } ?: defValue
        }

        override fun contains(key: String?): Boolean {
            return values.containsKey(key)
        }

        override fun edit(): SharedPreferences.Editor {
            return MemoryEditor()
        }

        override fun registerOnSharedPreferenceChangeListener(
            listener: SharedPreferences.OnSharedPreferenceChangeListener?
        ) {
        }

        override fun unregisterOnSharedPreferenceChangeListener(
            listener: SharedPreferences.OnSharedPreferenceChangeListener?
        ) {
        }

        private inner class MemoryEditor : SharedPreferences.Editor {

            private val changes = mutableMapOf<String, Any?>()
            private var clearRequested = false

            private fun put(
                key: String?,
                value: Any?
            ): SharedPreferences.Editor {
                changes[requireNotNull(key)] = value
                return this
            }

            override fun putString(
                key: String?,
                value: String?
            ): SharedPreferences.Editor = put(key, value)

            override fun putStringSet(
                key: String?,
                values: MutableSet<String>?
            ): SharedPreferences.Editor = put(key, values?.toSet())

            override fun putInt(
                key: String?,
                value: Int
            ): SharedPreferences.Editor = put(key, value)

            override fun putLong(
                key: String?,
                value: Long
            ): SharedPreferences.Editor = put(key, value)

            override fun putFloat(
                key: String?,
                value: Float
            ): SharedPreferences.Editor = put(key, value)

            override fun putBoolean(
                key: String?,
                value: Boolean
            ): SharedPreferences.Editor = put(key, value)

            override fun remove(
                key: String?
            ): SharedPreferences.Editor = put(key, null)

            override fun clear(): SharedPreferences.Editor {
                clearRequested = true
                return this
            }

            override fun commit(): Boolean {
                if (clearRequested) values.clear()

                for ((key, value) in changes) {
                    if (value == null) {
                        values.remove(key)
                    } else {
                        values[key] = value
                    }
                }

                // A failed disk commit can still change in-memory data.
                return !failCommits
            }

            override fun apply() {
                commit()
            }
        }
    }
}