plugins {
  alias(libs.plugins.android.application)
}

android {
  namespace = "com.lahmacuntube.app"
  compileSdk = 35

  defaultConfig {
    applicationId = "com.lahmacuntube.app"
    minSdk = 26
    targetSdk = 35
    versionCode = 1
    versionName = "1.0.0"
  }

  signingConfigs {
    create("release") {
      val ksPath = System.getenv("LAHMACUN_KEYSTORE") ?: ""
      if (ksPath.isNotEmpty() && file(ksPath).exists()) {
        storeFile = file(ksPath)
        storePassword = System.getenv("LAHMACUN_KS_PASS") ?: "lahmacun123"
        keyAlias = "lahmacuntube"
        keyPassword = System.getenv("LAHMACUN_KS_PASS") ?: "lahmacun123"
      }
    }
  }

  buildTypes {
    release {
      isMinifyEnabled = false
      signingConfig = signingConfigs.getByName("release")
    }
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }

  androidResources {
    noCompress += listOf("mp4", "webm", "png", "jpg", "ico")
  }
}

kotlin {
  jvmToolchain(17)
}
