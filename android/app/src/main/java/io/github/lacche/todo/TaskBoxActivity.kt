package io.github.lacche.todo

import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import kotlinx.coroutines.launch

/** The box above the keyboard: adds tasks (and stays open for the next), or edits one. */
class TaskBoxActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val list = intent.getStringExtra(LIST.name) ?: "short"
        val id = intent.getLongExtra(TASK_ID.name, 0)
        val old = intent.getStringExtra(TITLE.name) ?: ""
        val state = Store.state(applicationContext).value

        val field = EditText(this).apply {
            setText(old)
            setSelection(text.length)
            hint = state.text("newTask")
            setTextColor(state.color("text"))
            setHintTextColor(state.color("muted"))
            imeOptions = EditorInfo.IME_ACTION_SEND
            isSingleLine = true
        }
        fun send() {
            val title = field.text.toString().trim()
            val app = applicationContext
            if (id != 0L) {
                // Cleared text keeps the old text.
                if (title.isNotEmpty() && title != old) Api.scope.launch { if (!Api.rename(app, id, title)) failed(state) }
                finish()
            } else if (title.isNotEmpty()) {
                field.setText("")
                Api.scope.launch {
                    if (!Api.add(app, list, title)) {
                        failed(state)
                        if (field.text.isEmpty()) field.setText(title)
                    }
                }
            }
        }
        field.setOnEditorActionListener { _, action, _ ->
            if (action == EditorInfo.IME_ACTION_SEND) send()
            action == EditorInfo.IME_ACTION_SEND
        }
        val button = Button(this).apply {
            text = state.text("send")
            setTextColor(state.color("accent"))
            setBackgroundColor(state.color("surface"))
            setOnClickListener { send() }
        }
        setContentView(LinearLayout(this).apply {
            setBackgroundColor(state.color("surface"))
            val pad = (16 * resources.displayMetrics.density).toInt()
            setPadding(pad, pad, pad, pad)
            addView(field, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            addView(button)
        })
        window.setGravity(Gravity.BOTTOM)
        window.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        setFinishOnTouchOutside(true)
        field.requestFocus()
    }

    private fun failed(state: Snapshot) = Toast.makeText(applicationContext, state.text("offline"), Toast.LENGTH_LONG).show()
}
