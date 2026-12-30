plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Set by .github/workflows/android.yml. Without a keystore only the debug build is signed.
val keystore: String? = System.getenv("KEYSTORE_FILE")
val build = System.getenv("GITHUB_RUN_NUMBER")?.toInt() ?: 1

// The web app stays the one place to edit the look: colours come from the default theme and the icon from icons/ on every build.
val webRes = layout.buildDirectory.dir("web-res").get().asFile
val css = rootDir.resolve("../themes/default/shared.css").readText().substringAfter(":root {").substringBefore("}")
val colors = listOf("bg", "surface", "border", "text", "muted", "accent", "on-accent", "danger").joinToString("\n") { name ->
    val hex = Regex("--$name:\\s*(#[0-9a-fA-F]{6});").find(css)?.groupValues?.get(1) ?: error("--$name is not in themes/default/shared.css")
    "    <color name=\"web_${name.replace('-', '_')}\">$hex</color>"
}
webRes.resolve("values").apply { mkdirs() }.resolve("web_colors.xml").writeText("<resources>\n$colors\n</resources>\n")
rootDir.resolve("../icons/icon-512.png").copyTo(webRes.resolve("drawable-nodpi/web_icon.png"), overwrite = true)

android {
    namespace = "io.github.lacche.todo"
    compileSdk = 35
    defaultConfig {
        applicationId = "io.github.lacche.todo"
        minSdk = 26
        targetSdk = 35
        versionCode = build
        versionName = "1.$build"
    }
    sourceSets["main"].res.srcDir(webRes)
    signingConfigs {
        if (keystore != null) create("release") {
            storeFile = file(keystore)
            storePassword = System.getenv("KEYSTORE_PASSWORD")
            keyAlias = "todo"
            keyPassword = System.getenv("KEYSTORE_PASSWORD")
        }
    }
    buildTypes { release { signingConfig = signingConfigs.findByName("release") } }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.glance:glance-appwidget:1.1.1")
    implementation("androidx.work:work-runtime-ktx:2.9.1")
    implementation("androidx.activity:activity-ktx:1.9.3")
}
