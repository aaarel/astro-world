// Root Gradle build: pins AGP + Kotlin versions known to build with Gradle 8.10.2 on JDK 17.
plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
