package io.github.lacche.todo

import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.text.InputType
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch

/** Signs in to the hub. Laid out like the web app's login.html. */
class SignInActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setBackgroundDrawable(ColorDrawable(getColor(R.color.web_bg)))
        show()
    }

    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

    private fun box(fill: Int, radius: Int, border: Int? = null) = GradientDrawable().apply {
        setColor(getColor(fill))
        cornerRadius = dp(radius).toFloat()
        if (border != null) setStroke(dp(1), getColor(border))
    }

    private fun LinearLayout.add(view: View) =
        addView(view, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(12) })

    private fun label(value: String, size: Float, color: Int) = TextView(this).apply {
        text = value
        textSize = size
        typeface = Typeface.SERIF
        setTextColor(getColor(color))
    }

    private fun field(label: String, type: Int) = EditText(this).apply {
        hint = label
        inputType = InputType.TYPE_CLASS_TEXT or type
        typeface = Typeface.SERIF
        textSize = 16f
        setTextColor(getColor(R.color.web_text))
        setHintTextColor(getColor(R.color.web_muted))
        background = box(R.color.web_surface, 10, R.color.web_border)
        minHeight = dp(44)
        setPadding(dp(12), 0, dp(12), 0)
    }

    private fun button(label: String, onClick: Button.() -> Unit) = Button(this).apply {
        text = label
        isAllCaps = false
        textSize = 16f
        typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
        setTextColor(getColor(R.color.web_on_accent))
        background = box(R.color.web_accent, 22)
        stateListAnimator = null
        minHeight = dp(44)
        setOnClickListener { onClick() }
    }

    private fun show(error: String = "") {
        val state = Store.state(applicationContext).value
        val page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(24), dp(16), dp(24))
        }
        if (state.signedIn) {
            page.add(label(state.text("signedIn"), 18f, R.color.web_text))
            page.add(button(state.text("signOut")) {
                Api.signOut(applicationContext)
                lifecycleScope.launch { Api.sync(applicationContext) }
                show()
            })
        } else {
            val email = field(state.text("email"), InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS)
            val password = field(state.text("password"), InputType.TYPE_TEXT_VARIATION_PASSWORD)
            page.add(label(state.text("signIn"), 32f, R.color.web_text))
            page.add(email)
            page.add(password)
            page.add(label(error, 14f, R.color.web_danger))
            page.add(button(state.text("signIn")) {
                isEnabled = false
                lifecycleScope.launch {
                    try {
                        Api.signIn(applicationContext, email.text.toString().trim(), password.text.toString())
                        RefreshWorker.schedule(applicationContext)
                        show()
                    } catch (e: Exception) {
                        show(e.message ?: e.toString())
                    }
                }
            })
        }
        // The outer view keeps clear of the status bar; fitting the page itself would replace its own padding.
        setContentView(ScrollView(this).apply {
            fitsSystemWindows = true
            addView(page)
        })
    }
}
