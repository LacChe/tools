package io.github.lacche.todo

import android.content.Context
import android.content.SharedPreferences
import android.graphics.Color
import kotlinx.coroutines.flow.MutableStateFlow
import org.json.JSONArray
import org.json.JSONObject

// id is the client_id. It is empty in a list saved by an older version, until the next sync.
data class Task(val id: String, val list: String, val title: String, val done: Boolean)

/** Everything the widget draws. Colours and language are what the web app last saved. */
data class Snapshot(
    val signedIn: Boolean,
    val list: String,
    val tasks: List<Task>,
    val lang: String,
    val colors: Map<String, Int>,
    val failed: String?, // why the last sync failed
) {
    fun color(name: String): Int = colors[name] ?: DEFAULT_COLORS.getValue(name)
    fun text(key: String): String = (if (lang == "zh") ZH else EN).getValue(key)
}

// Used until the first sync. Same values as the web app's theme.
private val DEFAULT_COLORS = mapOf(
    "bg" to 0xFF0E1012.toInt(), "surface" to 0xFF121618.toInt(), "text" to 0xFFECE6D6.toInt(),
    "muted" to 0xFF9AA3A1.toInt(), "faint" to 0xFF626B69.toInt(), "ring" to 0xFF7A8A86.toInt(),
    "accent" to 0xFF8FBFB0.toInt(), "accent-2" to 0xFFA08A55.toInt(),
)
private val EN = mapOf(
    "short" to "Short-term", "long" to "Long-term", "empty" to "Nothing to do.", "signIn" to "Sign in",
    "signOut" to "Sign out", "email" to "Email", "password" to "Password", "newTask" to "New task", "send" to "Send",
    "offline" to "Could not sync", "templates" to "Templates", "noTemplates" to "No templates yet.",
    "editTemplates" to "Create or edit templates", "useArm" to "Tap again to replace",
    "signedIn" to "Signed in. Add the To-do widget to your home screen.",
)
private val ZH = mapOf(
    "short" to "短期", "long" to "长期", "empty" to "没有待办事项。", "signIn" to "登录",
    "signOut" to "退出登录", "email" to "邮箱", "password" to "密码", "newTask" to "新任务", "send" to "发送",
    "offline" to "无法同步", "templates" to "模板", "noTemplates" to "还没有模板。",
    "editTemplates" to "新建或编辑模板", "useArm" to "再点一次替换",
    "signedIn" to "已登录。请将“待办”小组件添加到主屏幕。",
)

/** The saved sign-in and the last list seen, so the widget has something to show offline. */
object Store {
    private lateinit var prefs: SharedPreferences
    private var flow: MutableStateFlow<Snapshot>? = null

    @Synchronized
    fun state(context: Context): MutableStateFlow<Snapshot> {
        if (!::prefs.isInitialized) prefs = context.applicationContext.getSharedPreferences("todo", Context.MODE_PRIVATE)
        return flow ?: MutableStateFlow(read()).also { flow = it }
    }

    fun get(context: Context, key: String): String? = state(context).let { prefs.getString(key, null) }

    fun put(context: Context, vararg values: Pair<String, String?>) {
        val state = state(context)
        prefs.edit().apply { values.forEach { (k, v) -> putString(k, v) } }.apply()
        state.value = read()
    }

    /** Changes a saved list in place, so the widget can show a change before the server has it. */
    @Synchronized
    fun edit(context: Context, key: String, change: (JSONArray) -> JSONArray) {
        val now = get(context, key) ?: "[]"
        put(context, key to change(JSONArray(now)).toString())
    }

    private fun read(): Snapshot {
        val rows = JSONArray(prefs.getString("tasks", "[]"))
        val colors = JSONObject(prefs.getString("colors", "{}")!!)
        return Snapshot(
            signedIn = prefs.getString("refresh", null) != null,
            list = prefs.getString("list", "short")!!,
            tasks = (0 until rows.length()).map { rows.getJSONObject(it) }
                .map { Task(it.optString("client_id"), it.getString("list"), it.getString("title"), it.getBoolean("done")) },
            lang = prefs.getString("lang", "en")!!,
            colors = colors.keys().asSequence().mapNotNull { name ->
                runCatching { name to Color.parseColor(colors.getString(name)) }.getOrNull()
            }.toMap(),
            failed = prefs.getString("failed", null),
        )
    }
}
