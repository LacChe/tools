package io.github.lacche.todo

import android.content.Context
import androidx.glance.appwidget.updateAll
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

// Same publishable values as auth.js. Access is enforced by row-level security.
private const val URL_BASE = "https://ystddrpqrtduvfwsdvft.supabase.co"
private const val KEY = "sb_publishable_Gg3S18BZDVZzGD1lU3F0Gw_rjTI3Qw0"

class HttpError(val code: Int, message: String) : Exception(message)

data class Template(val id: String, val name: String, val tasks: List<String>)

/** No network, or the server could not be reached. A refusal from the server is an HttpError instead. */
fun isNetworkFailure(e: Exception): Boolean = e is IOException

/** The line that says a sync failed. With no network there is nothing to add to it. */
fun failureLine(label: String, why: String): String = if (why.isEmpty()) label else "$label: $why"

/** A short reason to show: the status and the server's message, or the network error. */
fun reason(e: Exception): String = if (e is HttpError) {
    val json = runCatching { JSONObject(e.message ?: "") }.getOrNull()
    "${e.code} " + (json?.optString("message")?.ifEmpty { json.optString("msg") } ?: "")
} else {
    e.message ?: e.javaClass.simpleName
}

object Api {
    /** Outlives the add box, so closing it does not cancel a save. */
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val lock = Mutex() // one request at a time, so the refresh token is never used twice

    private fun http(method: String, path: String, body: String?, token: String?, ignoreDuplicates: Boolean = false): String {
        val c = URL(URL_BASE + path).openConnection() as HttpURLConnection
        try {
            c.requestMethod = method
            c.connectTimeout = 15000
            c.readTimeout = 15000
            c.setRequestProperty("apikey", KEY)
            if (token != null) c.setRequestProperty("Authorization", "Bearer $token")
            if (ignoreDuplicates) c.setRequestProperty("Prefer", "resolution=ignore-duplicates") // a resent add is not saved twice
            if (body != null) {
                c.doOutput = true
                c.setRequestProperty("Content-Type", "application/json")
                c.outputStream.use { it.write(body.toByteArray()) }
            }
            val ok = c.responseCode < 300
            val text = (if (ok) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            if (!ok) throw HttpError(c.responseCode, text)
            return text
        } finally {
            c.disconnect()
        }
    }

    private fun saveSession(context: Context, json: String) {
        val o = JSONObject(json)
        val expires = System.currentTimeMillis() / 1000 + o.getLong("expires_in")
        Store.put(context, "access" to o.getString("access_token"), "refresh" to o.getString("refresh_token"), "expires" to "$expires")
    }

    private fun token(context: Context): String {
        val expires = Store.get(context, "expires")?.toLong() ?: 0
        if (System.currentTimeMillis() / 1000 > expires - 60) {
            val body = JSONObject().put("refresh_token", Store.get(context, "refresh")).toString()
            try {
                saveSession(context, http("POST", "/auth/v1/token?grant_type=refresh_token", body, null))
            } catch (e: HttpError) {
                if (e.code == 400 || e.code == 401) signOut(context) // no longer valid: ask to sign in again
                throw e
            }
        }
        return Store.get(context, "access")!!
    }

    fun signOut(context: Context) =
        Store.put(context, "access" to null, "refresh" to null, "expires" to null, "tasks" to null, "templates" to null, "failed" to null, "outbox" to null)

    suspend fun signIn(context: Context, email: String, password: String) {
        withContext(Dispatchers.IO) {
            val body = JSONObject().put("email", email).put("password", password).toString()
            saveSession(context, http("POST", "/auth/v1/token?grant_type=password", body, null))
        }
        sync(context)
    }

    /** Saves the waiting changes, oldest first, then reads the list back. False if it has to be retried. */
    suspend fun sync(context: Context): Boolean {
        val ok = lock.withLock {
            withContext(Dispatchers.IO) {
                try {
                    var refused: String? = null
                    while (true) {
                        val next = JSONArray(Store.get(context, "outbox") ?: "[]").optJSONObject(0) ?: break
                        val token = token(context)
                        try {
                            http(next.getString("method"), next.getString("path"), next.optString("body").ifEmpty { null }, token, next.has("dedupe"))
                        } catch (e: HttpError) {
                            if (e.code == 401) Store.put(context, "expires" to "0") // sign in again on the next try
                            if (e.code == 401 || e.code == 429 || e.code >= 500) throw e // keep it and try later
                            refused = reason(e) // retrying would not help, so drop it
                        }
                        Store.edit(context, "outbox") { it.apply { remove(0) } }
                    }
                    val token = token(context)
                    val tasks = http("GET", "/rest/v1/todo_tasks?select=client_id,list,title,done&order=position,id", null, token)
                    val prefs = JSONArray(http("GET", "/rest/v1/todo_widget?select=lang,colors", null, token)).optJSONObject(0)
                    // A change made meanwhile is newer than this answer.
                    if (JSONArray(Store.get(context, "outbox") ?: "[]").length() == 0) Store.put(context, "tasks" to tasks)
                    Store.put(context, "failed" to refused)
                    if (prefs != null) Store.put(context, "lang" to prefs.getString("lang"), "colors" to prefs.getJSONObject("colors").toString())
                    // Last, and on its own: failing to read the templates must not lose the new tasks. The old list stays.
                    runCatching { http("GET", "/rest/v1/todo_templates?select=client_id,name,tasks&order=name", null, token) }
                        .onSuccess { Store.put(context, "templates" to it) }
                    true
                } catch (e: Exception) {
                    val offline = isNetworkFailure(e)
                    if (Store.get(context, "refresh") != null) Store.put(context, "failed" to if (offline) "" else reason(e))
                    if (offline) RefreshWorker.refreshOnReconnect(context)
                    false
                }
            }
        }
        TodoWidget().updateAll(context)
        return ok
    }

    /** Shows the change at once, then saves it in the background. It is kept until it has been sent. */
    private suspend fun change(context: Context, method: String, path: String, body: JSONObject?, dedupe: Boolean = false, show: (JSONArray) -> JSONArray) {
        Store.edit(context, "tasks", show)
        Store.edit(context, "outbox") { it.put(JSONObject().put("method", method).put("path", path).put("body", body?.toString() ?: "").apply { if (dedupe) put("dedupe", true) }) }
        TodoWidget().updateAll(context)
        RefreshWorker.retry(context) // in case the app is closed or offline before the line below finishes
        scope.launch { sync(context) }
    }

    private fun JSONArray.rows() = (0 until length()).map { getJSONObject(it) }
    private fun row(id: String, list: String, title: String) = JSONObject().put("client_id", id).put("list", list).put("title", title).put("done", false)
    private fun newId() = UUID.randomUUID().toString() // made here, so a new row can be changed before it is saved

    suspend fun add(context: Context, list: String, title: String) {
        val id = newId()
        change(context, "POST", "/rest/v1/todo_tasks?on_conflict=client_id", JSONObject().put("client_id", id).put("list", list).put("title", title), dedupe = true) {
            it.put(row(id, list, title))
        }
    }

    private suspend fun patch(context: Context, id: String, field: String, value: Any) =
        change(context, "PATCH", "/rest/v1/todo_tasks?client_id=eq.$id", JSONObject().put(field, value)) { tasks ->
            tasks.rows().forEach { if (it.optString("client_id") == id) it.put(field, value) }
            tasks
        }

    suspend fun setDone(context: Context, id: String, done: Boolean) = patch(context, id, "done", done)

    suspend fun rename(context: Context, id: String, title: String) = patch(context, id, "title", title)

    suspend fun delete(context: Context, id: String) =
        change(context, "DELETE", "/rest/v1/todo_tasks?client_id=eq.$id", null) { tasks -> JSONArray(tasks.rows().filter { it.optString("client_id") != id }) }

    /** The templates saved at the last sync, or null if none have been saved yet. */
    fun templates(context: Context): List<Template>? = Store.get(context, "templates")?.let { saved ->
        JSONArray(saved).rows().map { row ->
            val tasks = row.getJSONArray("tasks")
            Template(row.getString("client_id"), row.getString("name"), (0 until tasks.length()).map { tasks.getString(it) })
        }
    }

    /** Replaces the short-term list with the template's tasks. Sending it twice does nothing the second time. */
    suspend fun applyTemplate(context: Context, template: Template) {
        val ids = template.tasks.map { newId() }
        change(context, "POST", "/rest/v1/rpc/todo_apply_template_once", JSONObject().put("p_template", template.id).put("p_task_ids", JSONArray(ids))) { tasks ->
            val kept = tasks.rows().filter { it.getString("list") != "short" }
            JSONArray(kept + template.tasks.mapIndexed { i, title -> row(ids[i], "short", title) })
        }
    }
}
