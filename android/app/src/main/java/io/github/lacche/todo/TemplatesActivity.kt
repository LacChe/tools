package io.github.lacche.todo

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch

// Templates are written in the web app, so there is one editor.
private const val EDITOR = "https://lacche.github.io/tools/tools/todo/#templates"

/** Picks a template from the widget. Asks for a second tap when unfinished tasks would be lost. */
class TemplatesActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val state = Store.state(applicationContext).value
        val wouldLose = state.tasks.any { it.list == "short" && !it.done }
        val pad = (16 * resources.displayMetrics.density).toInt()
        val page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(state.color("surface"))
            setPadding(pad, pad, pad, pad)
        }
        fun label(value: String) = TextView(this).apply {
            text = value
            textSize = 16f
            setTextColor(state.color("muted"))
        }
        fun button(value: String, color: String, onClick: Button.() -> Unit) = Button(this).apply {
            text = value
            isAllCaps = false
            setTextColor(state.color(color))
            setBackgroundColor(state.color("surface"))
            setOnClickListener { onClick() }
        }
        val templates = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        page.addView(label(state.text("templates")))
        page.addView(templates)
        page.addView(button(state.text("editTemplates"), "accent") {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(EDITOR)))
            finish()
        })
        setContentView(ScrollView(this).apply { addView(page) })
        window.setGravity(Gravity.BOTTOM)
        window.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        setFinishOnTouchOutside(true)

        var shown: List<Template>? = null
        fun show(rows: List<Template>) {
            shown = rows
            templates.removeAllViews()
            if (rows.isEmpty()) templates.addView(label(state.text("noTemplates")))
            for (template in rows) {
                var armed = false
                templates.addView(button(template.name, "text") {
                    if (wouldLose && !armed) {
                        armed = true
                        text = "${template.name} · ${state.text("useArm")}"
                    } else {
                        val app = applicationContext
                        Api.scope.launch { Api.applyTemplate(app, template) }
                        finish()
                    }
                })
            }
        }
        // The saved list shows at once, then again if a sync finds it has changed.
        Api.templates(applicationContext)?.let(::show)
        lifecycleScope.launch {
            val app = applicationContext
            Api.scope.launch { Api.sync(app) }.join() // closing this screen does not cancel the sync
            val fresh = Api.templates(app)
            if (fresh == null) templates.addView(label(state.text("offline")))
            else if (fresh != shown) show(fresh)
        }
    }
}
