import java.io.FileInputStream
import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

val keystoreProperties = Properties()
val keystorePropertiesFile = rootProject.file("key.properties")
if (keystorePropertiesFile.exists()) {
    FileInputStream(keystorePropertiesFile).use { keystoreProperties.load(it) }
}

val isReleaseBuildRequested = gradle.startParameter.taskNames.any {
    it.contains("Release", ignoreCase = true)
}

android {
    namespace = "com.example.devops_learning_app"
    compileSdk = maxOf(flutter.compileSdkVersion, 37)
    ndkVersion = flutter.ndkVersion

    compileOptions {
        isCoreLibraryDesugaringEnabled = true
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.example.devops_learning_app"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        if (keystorePropertiesFile.exists()) {
            create("release") {
                val alias = keystoreProperties.getProperty("keyAlias")?.trim()
                val keyPass = keystoreProperties.getProperty("keyPassword")?.trim()
                val storePath = keystoreProperties.getProperty("storeFile")?.trim()
                val storePass = keystoreProperties.getProperty("storePassword")?.trim()
                if (!alias.isNullOrEmpty() && !keyPass.isNullOrEmpty() && !storePath.isNullOrEmpty() && !storePass.isNullOrEmpty()) {
                    keyAlias = alias
                    keyPassword = keyPass
                    storeFile = rootProject.file(storePath)
                    storePassword = storePass
                }
            }
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("debug")
        }
        release {
            val releaseConfig = signingConfigs.findByName("release")
            val releaseConfigured = releaseConfig?.storeFile != null &&
                releaseConfig.storeFile?.exists() == true &&
                !releaseConfig.keyAlias.isNullOrEmpty()
            if (isReleaseBuildRequested && !releaseConfigured) {
                throw GradleException(
                    "Release signing is not configured. Create gitignored mobile/android/key.properties " +
                        "and keystore before building a release APK or App Bundle."
                )
            }
            if (releaseConfigured) {
                signingConfig = releaseConfig
            }
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")
}

if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}
