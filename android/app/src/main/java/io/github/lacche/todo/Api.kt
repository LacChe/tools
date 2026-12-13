package io.github.lacche.todo

import android.content.Context
import androidx.glance.appwidget.updateAll
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

// Same publishable values as auth.js. Access is enforced by row-level security.
private const val URL_BASE = "https://ystddrpqrtduvfwsdvft.supabase.co"
private const val KEY = "sb_publishable_Gg3S18BZDVZzGD1lU3F0Gw_rjTI3Qw0"

class HttpError(val code: Int, message: String) : Exception(message)

data class Template(val id: Long, val name: String)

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

    private fun http(method: String, path: String, body: String?, token: String?): String {
        val c = URL(URL_BASE + path).openConnection() as HttpURLConnection
        try {
            c.requestMethod = method
            c.connectTimeout = 15000
            c.readTimeout = 15000
            c.setRequestProperty("apikey", KEY)
            if (token != null) c.setRequestProperty("Authorization", "Bearer $token")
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
        Store.put(context, "access" to null, "refresh" to null, "expires" to null, "tasks" to null, "failed" to null)

    suspend fun signIn(context: Context, email: String, password: String) {
        withContext(Dispatchers.IO) {
            val body = JSONObject().put("email", email).put("password", password).toString()
            saveSession(context, http("POST", "/auth/v1/token?grant_type=password", body, null))
        }
        sync(context)
    }

    /** Sends the change if there is one, then reads the list back. Returns false if either failed. */
    private suspend fun run(context: Context, change: ((String) -> Unit)?): Boolean {
        val ok = lock.withLock {
            withContext(Dispatchers.IO) {
                try {
                    val token = token(context)
                    change?.invoke(token)
                    val tasks = http("GET", "/rest/v1/todo_tasks?select=id,list,title,done&order=position,id", null, token)
                    val prefs = JSONArray(http("GET", "/rest/v1/todo_widget?select=lang,colors", null, token)).optJSONObject(0)
                    Store.put(context, "tasks" to tasks, "failed" to null)
                    if (prefs != null) Store.put(context, "lang" to prefs.getString("lang"), "colors" to prefs.getJSONObject("colors").toString())
                    true
                } catch (e: Exception) {
                    if (Store.get(context, "refresh") != null) Store.put(context, "failed" to reason(e))
                    false
                }
            }
        }
        TodoWidget().updateAll(context)
        return ok
    }

    suspend fun sync(context: Context) = run(context, null)

    suspend fun templates(context: Context): List<Template> = lock.withLock {
        withContext(Dispatchers.IO) {
            val rows = JSONArray(http("GET", "/rest/v1/todo_templates?select=id,name&order=name", null, token(context)))
            (0 until rows.length()).map { rows.getJSONObject(it) }.map { Template(it.getLong("id"), it.getString("name")) }
        }
    }

    /** Replaces the short-term list with the template's tasks. */
    suspend fun applyTemplate(context: Context, id: Long) = run(context) {
        http("POST", "/rest/v1/rpc/todo_apply_template", JSONObject().put("p_template_id", id).toString(), it)
    }

    suspend fun add(context: Context, list: String, title: String) = run(context) {
        http("POST", "/rest/v1/todo_tasks", JSONObject().put("list", list).put("title", title).toString(), it)
    }

    private suspend fun patch(context: Context, id: Long, body: JSONObject) = run(context) {
        http("PATCH", "/rest/v1/todo_tasks?id=eq.$id", body.toString(), it)
    }

    suspend fun setDone(context: Context, id: Long, done: Boolean) = patch(context, id, JSONObject().put("done", done))

    suspend fun rename(context: Context, id: Long, title: String) = patch(context, id, JSONObject().put("title", title))

    suspend fun delete(context: Context, id: Long) = run(context) { http("DELETE", "/rest/v1/todo_tasks?id=eq.$id", null, it) }
}
