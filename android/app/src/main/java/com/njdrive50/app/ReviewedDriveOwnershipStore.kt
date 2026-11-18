package com.njdrive50.app

import android.content.Context
import android.util.AtomicFile
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

/** Local support-reviewed deletion proofs. No bridge/API can create these proofs. */
internal class ReviewedDriveOwnershipStore(context: Context) {
    private val baseFile = File(context.filesDir, "njdrive50-reviewed-drive-ownership.json")
    private val atomicFile = AtomicFile(baseFile)

    fun read(): Map<String, DriveDeletionPlanner.ReviewedOwnership> {
        if (!baseFile.exists() && !File(baseFile.path + ".bak").exists()) return emptyMap()
        try {
            val text = atomicFile.openRead().bufferedReader(Charsets.UTF_8).use { it.readText() }
            val root = JSONObject(text)
            require(root.getInt("version") == 1)
            val entries = root.getJSONArray("entries")
            val result = linkedMapOf<String, DriveDeletionPlanner.ReviewedOwnership>()
            for (index in 0 until entries.length()) {
                val entry = entries.getJSONObject(index)
                val id = entry.getString("driveId")
                val owner = entry.getString("ownerUserId")
                val sessionStart = entry.getLong("sessionStartedAtMs")
                val finalizedStart = entry.getLong("finalizedStartedAtMs")
                require(id.isNotBlank() && owner.isNotBlank())
                require(sessionStart > 0L && finalizedStart > 0L && !result.containsKey(id))
                result[id] = DriveDeletionPlanner.ReviewedOwnership(owner, sessionStart, finalizedStart)
            }
            return result
        } catch (error: Exception) {
            throw DriveOwnership.AccessException(
                "RUNTIME_UNAVAILABLE", "Reviewed drive ownership could not be read. Contact support@njdrive50.com."
            )
        }
    }

    fun remove(ids: Set<String>) {
        if (ids.isEmpty()) return
        val current = read()
        if (ids.none { current.containsKey(it) }) return
        val entries = JSONArray()
        for ((id, proof) in current) {
            if (id in ids) continue
            entries.put(JSONObject().apply {
                put("driveId", id)
                put("ownerUserId", proof.ownerUserId)
                put("sessionStartedAtMs", proof.sessionStartedAtMs)
                put("finalizedStartedAtMs", proof.finalizedStartedAtMs)
            })
        }
        val content = JSONObject().put("version", 1).put("entries", entries).toString()
        var stream: FileOutputStream? = null
        try {
            val output = atomicFile.startWrite()
            stream = output
            output.write(content.toByteArray(Charsets.UTF_8))
            atomicFile.finishWrite(output)
        } catch (error: Exception) {
            stream?.let { atomicFile.failWrite(it) }
            throw DriveOwnership.AccessException(
                "RUNTIME_UNAVAILABLE", "Reviewed ownership cleanup was not confirmed. Retry deletion."
            )
        }
        if (read() != current.filterKeys { it !in ids }) {
            throw DriveOwnership.AccessException(
                "RUNTIME_UNAVAILABLE", "Reviewed ownership cleanup was not confirmed. Retry deletion."
            )
        }
    }
}
