plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Set by .github/workflows/android.yml. Without a keystore only the debug build is signed.
val keystore: String? = System.getenv("KEYSTORE_FILE")
val build = System.getenv("GITHUB_RUN_NUMBER")?.toInt() ?: 1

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
