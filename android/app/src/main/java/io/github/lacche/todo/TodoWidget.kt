package io.github.lacche.todo

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.ColorFilter
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.action.Action
import androidx.glance.action.ActionParameters
import androidx.glance.action.actionParametersOf
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.lazy.LazyColumn
import androidx.glance.appwidget.lazy.items
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.text.Text
import androidx.glance.text.TextDecoration
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import kotlinx.coroutines.launch

val TASK_ID = ActionParameters.Key<Long>("id")
val LIST = ActionParameters.Key<String>("list")
val TITLE = ActionParameters.Key<String>("title")
val OP = ActionParameters.Key<String>("op")
val DONE = ActionParameters.Key<Boolean>("done")

class TodoReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = TodoWidget()

    override fun onUpdate(context: Context, appWidgetManager: android.appwidget.AppWidgetManager, appWidgetIds: IntArray) {
        super.onUpdate(context, appWidgetManager, appWidgetIds)
        RefreshWorker.schedule(context)
    }
}

class TodoWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val flow = Store.state(context)
        provideContent {
            val state by flow.collectAsState()
            Content(state)
        }
    }
}

/** Every tap on the widget that changes something. */
class Tap : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        when (parameters[OP]) {
            "list" -> {
                Store.put(context, "list" to parameters[LIST])
                TodoWidget().update(context, glanceId)
            }
            // A task still waiting for its number cannot be changed yet.
            "done" -> if (parameters[TASK_ID]!! > 0) Api.setDone(context, parameters[TASK_ID]!!, parameters[DONE]!!)
            "delete" -> if (parameters[TASK_ID]!! > 0) Api.delete(context, parameters[TASK_ID]!!)
            "refresh" -> Api.scope.launch { Api.sync(context) }
        }
    }
}

private fun tap(op: String, vararg more: ActionParameters.Pair<out Any>): Action =
    actionRunCallback<Tap>(actionParametersOf(OP to op, *more))

private fun style(argb: Int, size: Int = 16, struck: Boolean = false) = TextStyle(
    color = ColorProvider(Color(argb)),
    fontSize = size.sp,
    textDecoration = if (struck) TextDecoration.LineThrough else TextDecoration.None,
)

@Composable
private fun Content(state: Snapshot) {
    Column(GlanceModifier.fillMaxSize().background(Color(state.color("bg")).copy(alpha = 0.75f)).cornerRadius(24.dp).padding(8.dp)) {
        if (!state.signedIn) {
            Text(state.text("signIn"), GlanceModifier.padding(12.dp).clickable(actionStartActivity<SignInActivity>()), style(state.color("accent")))
            return@Column
        }
        Row(GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            // No Spacers here: one without a size stretched the row and pushed everything after it off the widget.
            Row(GlanceModifier.defaultWeight()) {
                for (name in listOf("short", "long")) {
                    val active = state.list == name
                    // No words: Short-term is on the left, Long-term on the right, and the shown list is the bright one.
                    // The outer box is the tap area, as tall as the buttons; the pill inside is as tall as their icons.
                    Box(GlanceModifier.width(48.dp).height(36.dp).clickable(tap("list", LIST to name)), contentAlignment = Alignment.Center) {
                        val accent = Color(state.color("accent"))
                        Box(
                            GlanceModifier.width(40.dp).height(20.dp).cornerRadius(10.dp)
                                .background(if (active) accent else accent.copy(alpha = 0.3f)),
                        ) {}
                    }
                }
            }
            // Drawn icons in equal boxes: text symbols sit at different heights.
            if (state.list == "short") IconButton(R.drawable.ic_templates, state.color("muted"), actionStartActivity<TemplatesActivity>())
            IconButton(R.drawable.ic_refresh, state.color("muted"), tap("refresh"))
            IconButton(R.drawable.ic_add, state.color("accent"), actionStartActivity<TaskBoxActivity>(actionParametersOf(LIST to state.list)))
        }
        if (state.failed != null) Text("${state.text("offline")}: ${state.failed}", GlanceModifier.padding(4.dp), style(state.color("muted"), 12))
        val rows = state.tasks.filter { it.list == state.list }
        if (rows.isEmpty()) Text(state.text("empty"), GlanceModifier.padding(12.dp), style(state.color("muted"), 14))
        else LazyColumn(GlanceModifier.fillMaxWidth()) {
            items(rows, { it.id }) { task -> TaskRow(state, task) }
        }
    }
}

@Composable
private fun IconButton(icon: Int, argb: Int, action: Action) {
    Box(GlanceModifier.size(36.dp).clickable(action), contentAlignment = Alignment.Center) {
        Image(ImageProvider(icon), null, GlanceModifier.size(22.dp), colorFilter = ColorFilter.tint(ColorProvider(Color(argb))))
    }
}

@Composable
private fun TaskRow(state: Snapshot, task: Task) {
    Row(GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        // A drawn circle: the text symbols were too small. The box around it is the tap area.
        Box(
            GlanceModifier.width(52.dp).height(44.dp).clickable(tap("done", TASK_ID to task.id, DONE to !task.done)),
            contentAlignment = Alignment.Center,
        ) {
            Image(
                ImageProvider(if (task.done) R.drawable.bubble_done else R.drawable.bubble_open), null, GlanceModifier.size(26.dp),
                colorFilter = ColorFilter.tint(ColorProvider(Color(state.color(if (task.done) "accent" else "muted")))),
            )
        }
        Text(
            task.title,
            GlanceModifier.defaultWeight().padding(vertical = 10.dp).clickable(
                if (task.id < 0) tap("refresh") else actionStartActivity<TaskBoxActivity>(actionParametersOf(LIST to task.list, TASK_ID to task.id, TITLE to task.title)),
            ),
            style(state.color(if (task.done) "muted" else "text"), struck = task.done),
        )
        if (task.done) Text("×", GlanceModifier.padding(horizontal = 12.dp).clickable(tap("delete", TASK_ID to task.id)), style(state.color("muted"), 22))
    }
}
