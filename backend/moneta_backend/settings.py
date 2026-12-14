from datetime import timedelta
from pathlib import Path
import os

import dj_database_url
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR.parent / ".env")


def env_list(name, default=""):
    return [
        item.strip() for item in os.getenv(name, default).split(",") if item.strip()
    ]


# Vercel sets VERCEL=1 in builds and functions; there the defaults switch to production.
ON_VERCEL = bool(os.getenv("VERCEL"))

SECRET_KEY = os.getenv("SECRET_KEY") or (
    "" if ON_VERCEL else "dev-only-insecure-key-change-me-before-deploying"
)
if not SECRET_KEY:
    raise RuntimeError("Set the SECRET_KEY environment variable in the Vercel project.")
DEBUG = os.getenv("DEBUG", "false" if ON_VERCEL else "true").lower() == "true"
ALLOWED_HOSTS = env_list("ALLOWED_HOSTS", "localhost,127.0.0.1")
CSRF_TRUSTED_ORIGINS = env_list("CSRF_TRUSTED_ORIGINS")
if ON_VERCEL:
    # Preview and production URLs all end in .vercel.app; add a custom domain via ALLOWED_HOSTS.
    ALLOWED_HOSTS.append(".vercel.app")
    CSRF_TRUSTED_ORIGINS.append("https://*.vercel.app")
    # Vercel terminates TLS, so trust its forwarded protocol header (Django admin, redirects).
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "corsheaders",
    "drf_spectacular",
    "users",
    "ledger",
    "news",
    "markets",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    # Picks English, Kazakh or Russian from the Accept-Language header the frontend sends.
    "django.middleware.locale.LocaleMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "moneta_backend.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "moneta_backend.wsgi.application"

# Postgres via DATABASE_URL (docker-compose provides one). SQLite only as a zero-setup fallback.
DATABASES = {
    "default": dj_database_url.config(
        default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}",
        conn_max_age=60,
        # Serverless instances sit idle between requests; drop a connection the pooler closed.
        conn_health_checks=True,
    )
}

if ON_VERCEL and not os.getenv("DATABASE_URL"):
    # Functions have a read-only, per-instance disk: SQLite would lose every write.
    raise RuntimeError(
        "Connect a Postgres database (DATABASE_URL) to the Vercel project."
    )

AUTH_USER_MODEL = "users.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
]

LANGUAGE_CODE = "en"
LANGUAGES = [("en", "English"), ("kk", "Қазақша"), ("ru", "Русский")]
TIME_ZONE = "Asia/Almaty"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# NFR1: statements are parsed in memory and never written to disk. Only the memory
# handler is enabled, so a file above the limit is rejected instead of spooled to /tmp.
STATEMENT_MAX_BYTES = 10 * 1024 * 1024
FILE_UPLOAD_HANDLERS = ["django.core.files.uploadhandler.MemoryFileUploadHandler"]
FILE_UPLOAD_MAX_MEMORY_SIZE = STATEMENT_MAX_BYTES

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticated",),
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "COERCE_DECIMAL_TO_STRING": False,
    "EXCEPTION_HANDLER": "moneta_backend.i18n.exception_handler",
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(hours=1),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=14),
    "ROTATE_REFRESH_TOKENS": True,
    # Turns a refresh for a deleted user into 401 instead of a 500.
    "TOKEN_REFRESH_SERIALIZER": "users.serializers.RefreshSerializer",
}

SPECTACULAR_SETTINGS = {
    "TITLE": "MONETA API",
    "DESCRIPTION": "Combined spending review across bank statements and cash.",
    "VERSION": "0.1.0",
}

CORS_ALLOWED_ORIGINS = env_list(
    "CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)

# A10-P07: confirmation emails. The console backend prints them in development; set
# EMAIL_BACKEND and the SMTP variables in production.
EMAIL_BACKEND = os.getenv(
    "EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend"
)
EMAIL_HOST = os.getenv("EMAIL_HOST", "localhost")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "25"))
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = os.getenv("EMAIL_USE_TLS", "false").lower() == "true"
# Password reset links are valid for one hour.
PASSWORD_RESET_TIMEOUT = 60 * 60
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "MONETA <no-reply@moneta.local>")
# Where the confirmation link points to.
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")

# Finance headlines, read on the server and cached, in the app's language. No API keys.
# English and Russian lists: Google News RSS search. Kazakh, and the featured cards with
# pictures in every language: Bing News RSS search (see news/feed.py for why).
NEWS_QUERY = os.getenv(
    "NEWS_QUERY",
    '("курс тенге" OR "базовая ставка" OR инфляция OR "цена золота" OR "золото дорожает"'
    ' OR депозиты OR вклады OR Нацбанк OR "фондовый рынок" OR "цены на продукты")'
    " Казахстан when:2d",
)
NEWS_QUERY_EN = os.getenv(
    "NEWS_QUERY_EN",
    'Kazakhstan (tenge OR "National Bank" OR inflation OR "base rate" OR gold'
    " OR deposits OR investment) when:2d",
)
# Bing's search takes plain words: OR and quotes return nothing there.
NEWS_FEATURED_QUERY = os.getenv("NEWS_FEATURED_QUERY", "Нацбанк Казахстан")
NEWS_FEATURED_QUERY_EN = os.getenv(
    "NEWS_FEATURED_QUERY_EN", "Kazakhstan National Bank tenge"
)
NEWS_FEATURED_QUERY_KK = os.getenv("NEWS_FEATURED_QUERY_KK", "Ұлттық банк теңге")
# Bing searches whose recent pictured headlines are mixed into the headline list, so it
# has previews (Google's feed has no pictures). Comma-separated; empty turns it off.
NEWS_PICTURE_QUERIES = os.getenv(
    "NEWS_PICTURE_QUERIES",
    "курс тенге,инфляция Казахстан,депозиты Казахстан,Нацбанк Казахстан,золото Казахстан",
)
NEWS_PICTURE_QUERIES_EN = os.getenv(
    "NEWS_PICTURE_QUERIES_EN",
    "Kazakhstan tenge,Kazakhstan inflation,Kazakhstan economy",
)
NEWS_PICTURE_QUERIES_KK = os.getenv("NEWS_PICTURE_QUERIES_KK", "теңге,инфляция,депозит")
NEWS_COUNTRY = os.getenv("NEWS_COUNTRY", "KZ")
NEWS_CACHE_SECONDS = int(os.getenv("NEWS_CACHE_SECONDS", "1800"))
NEWS_TIMEOUT_SECONDS = float(os.getenv("NEWS_TIMEOUT_SECONDS", "5"))
# Yahoo Finance world market headlines (English only): searches, tickers or words.
NEWS_YAHOO_QUERIES = os.getenv("NEWS_YAHOO_QUERIES", "^GSPC,bitcoin,gold,KSPI")

# Markets page: prices from Yahoo Finance's public chart endpoint (no key), cached.
MARKETS_CACHE_SECONDS = int(os.getenv("MARKETS_CACHE_SECONDS", "600"))
MARKETS_TIMEOUT_SECONDS = float(os.getenv("MARKETS_TIMEOUT_SECONDS", "5"))

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "INFO"},
}
