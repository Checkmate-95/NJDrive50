package com.njdrive50.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class DriveAccountContextTest {
    private class Backend {
        var record: String? = null
        var writable = true
        fun store(coordinator: DriveAccountContextStore.Coordinator = DriveAccountContextStore.Coordinator()) =
            DriveAccountContextStore({ record }, { value ->
                if (writable) { record = value; true } else false
            }, coordinator)
    }

    private fun expectCode(code: String, operation: () -> Unit) {
        try {
            operation()
            fail("Expected account access to be rejected.")
        } catch (error: DriveOwnership.AccessException) {
            assertEquals(code, error.code)
        }
    }

    @Test
    fun contextSurvivesServiceAndProcessRecreation() {
        val backend = Backend()
        val first = backend.store()
        val account = first.begin("account-a")
        assertTrue(first.persist(account))
        val recreated = backend.store()
        assertEquals(account, recreated.requireCurrent("account-a", account.revision))
        assertTrue(recreated.recordingAllowed("account-a"))
    }

    @Test
    fun persistedSignOutBlocksRecoveryAfterRecreation() {
        val backend = Backend()
        val store = backend.store()
        store.persist(store.begin("account-a"))
        store.persist(store.begin(null))
        val recreated = backend.store()
        expectCode("AUTH_REQUIRED") { recreated.requireCurrent("account-a") }
        assertFalse(recreated.recordingAllowed("account-a"))
    }

    @Test
    fun pendingTransitionBlocksCommandsBeforePersistence() {
        val backend = Backend()
        val coordinator = DriveAccountContextStore.Coordinator()
        val plugin = backend.store(coordinator)
        val service = backend.store(coordinator)
        val account = plugin.begin("account-a")
        plugin.persist(account)
        plugin.begin("account-b")
        expectCode("ACCOUNT_CONTEXT_CHANGED") {
            service.requireCurrent("account-a", account.revision)
        }
        assertFalse(service.recordingAllowed("account-a"))
    }

    @Test
    fun anOlderWriteCannotOverwriteANewerTransition() {
        val backend = Backend()
        val store = backend.store()
        val older = store.begin("account-a")
        val newer = store.begin("account-b")
        assertFalse(store.persist(older))
        assertTrue(store.persist(newer))
        assertFalse(store.persist(older))
        assertEquals(newer, backend.store().current())
    }

    @Test
    fun switchingAwayAndBackInvalidatesAnOldPermissionCallback() {
        val backend = Backend()
        val store = backend.store()
        val permissionAccount = store.begin("account-a")
        store.persist(permissionAccount)
        store.persist(store.begin("account-b"))
        val current = store.begin("account-a")
        store.persist(current)
        assertNotEquals(permissionAccount.revision, current.revision)
        expectCode("ACCOUNT_CONTEXT_CHANGED") {
            store.requireCurrent("account-a", permissionAccount.revision)
        }
    }

    @Test
    fun repeatingTheSameAccountDoesNotInterruptRecording() {
        val backend = Backend()
        val store = backend.store()
        val first = store.begin("account-a")
        store.persist(first)
        val repeated = store.begin("account-a")
        assertEquals(first, repeated)
        assertTrue(store.recordingAllowed("account-a"))
        assertTrue(store.persist(repeated))
    }

    @Test
    fun failedPersistenceKeepsOldCommandsBlockedUntilRetry() {
        val backend = Backend()
        val store = backend.store()
        store.persist(store.begin("account-a"))
        val next = store.begin("account-b")
        backend.writable = false
        expectCode("ACCOUNT_CONTEXT_UNAVAILABLE") { store.persist(next) }
        assertFalse(store.recordingAllowed("account-a"))
        expectCode("ACCOUNT_CONTEXT_CHANGED") { store.requireCurrent("account-b") }
        backend.writable = true
        assertTrue(store.persist(next))
        assertTrue(store.recordingAllowed("account-b"))
    }

    @Test
    fun missingOrCorruptContextNeverAuthorizesRecording() {
        val backend = Backend()
        val store = backend.store()
        expectCode("AUTH_REQUIRED") { store.requireCurrent("account-a") }
        backend.record = "broken"
        expectCode("ACCOUNT_CONTEXT_UNAVAILABLE") { store.requireCurrent("account-a") }
        assertFalse(store.recordingAllowed("account-a"))
        val repaired = store.begin("account-a")
        store.persist(repaired)
        assertEquals(repaired, store.current())
    }

    @Test
    fun anotherAccountCannotUseTheSavedRevision() {
        val backend = Backend()
        val store = backend.store()
        val account = store.begin("account-a")
        store.persist(account)
        expectCode("OWNER_MISMATCH") { store.requireCurrent("account-b", account.revision) }
        assertFalse(store.recordingAllowed(null))
        assertFalse(store.recordingAllowed("account-b"))
    }

    @Test
    fun anOldIntentWithoutARevisionCannotAuthorizeACommand() {
        val backend = Backend()
        val store = backend.store()
        store.persist(store.begin("account-a"))
        expectCode("ACCOUNT_CONTEXT_CHANGED") { store.requireCurrent("account-a", "") }
    }
}
