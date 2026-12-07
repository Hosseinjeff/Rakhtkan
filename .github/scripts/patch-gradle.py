#!/usr/bin/env python3
"""Patch the throw-away Capacitor Android project before it is built.

Capacitor generates a fresh `app/build.gradle` on the CI machine; this script
gives it the game's version number and, when a signing key is available, a
release signing config that reads the passwords from the environment rather
than writing them into a file.

Usage: python3 patch-gradle.py <path-to-app/build.gradle>
Env: APP_VERSION_NAME, APP_VERSION_CODE, HAS_KEYSTORE ('true' or 'false')
"""

import os
import re
import sys

SIGNING_BLOCK = '''    signingConfigs {
        release {
            storeFile file("rakhtkan-release.jks")
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias System.getenv("KEY_ALIAS") ?: "rakhtkan"
            keyPassword System.getenv("KEYSTORE_PASSWORD")
        }
    }
'''


def main() -> int:
    path = sys.argv[1]
    text = open(path, encoding="utf-8").read()

    version_name = os.environ.get("APP_VERSION_NAME", "0.2.0")
    version_code = os.environ.get("APP_VERSION_CODE", "1")

    text, count_code = re.subn(r"versionCode\s+\d+", f"versionCode {version_code}", text, count=1)
    text, count_name = re.subn(r'versionName\s+"[^"]*"', f'versionName "{version_name}"', text, count=1)
    if not count_code or not count_name:
        print("versionCode/versionName not found in build.gradle", file=sys.stderr)
        return 1

    if os.environ.get("HAS_KEYSTORE") == "true":
        if "signingConfigs" in text:
            print("signingConfigs already present, leaving it alone")
        else:
            text = text.replace("    buildTypes {", SIGNING_BLOCK + "    buildTypes {", 1)
            text, count = re.subn(
                r"buildTypes \{\s*release \{",
                "buildTypes {\n        release {\n            signingConfig signingConfigs.release",
                text,
                count=1,
            )
            if not count:
                print("release build type not found in build.gradle", file=sys.stderr)
                return 1

    open(path, "w", encoding="utf-8").write(text)
    print(f"Patched {path}: version {version_name} ({version_code})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
