package io.github.lacche.todo

import android.os.Bundle
import android.text.InputType
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch

class SignInActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        show()
    }

    private fun show(error: String = "") {
        val state = Store.state(applicationContext).value
        val page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            val pad = (24 * resources.displayMetrics.density).toInt()
            setPadding(pad, pad, pad, pad)
        }
        if (state.signedIn) {
            page.addView(TextView(this).apply { text = state.text("signedIn"); textSize = 18f })
            page.addView(Button(this).apply {
                text = state.text("signOut")
                setOnClickListener {
                    Api.signOut(applicationContext)
                    lifecycleScope.launch { Api.sync(applicationContext) }
                    show()
                }
            })
        } else {
            val email = EditText(this).apply {
                hint = state.text("email")
                inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
            }
            val password = EditText(this).apply {
                hint = state.text("password")
                inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            }
            page.addView(email)
            page.addView(password)
            page.addView(Button(this).apply {
                text = state.text("signIn")
                setOnClickListener {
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
                }
            })
            page.addView(TextView(this).apply { text = error })
        }
        // The outer view keeps clear of the status bar; fitting the page itself would replace its own padding.
        setContentView(ScrollView(this).apply {
            fitsSystemWindows = true
            addView(page)
        })
    }
}
