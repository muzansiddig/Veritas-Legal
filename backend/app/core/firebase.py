import os
import json
import logging

logger = logging.getLogger("veritas.firebase")

try:
    import firebase_admin
    from firebase_admin import credentials, storage, firestore
    FIREBASE_AVAILABLE = True
except ImportError:
    firebase_admin = None
    credentials = None
    storage = None
    firestore = None
    FIREBASE_AVAILABLE = False


def initialize_firebase():
    """
    Initializes Firebase Admin SDK if credentials are available and valid.
    Gracefully falls back to local encrypted storage otherwise.
    """
    if not FIREBASE_AVAILABLE:
        logger.info("Firebase Admin SDK not installed. Using local persistent evidence storage.")
        return

    try:
        firebase_admin.get_app()
        return
    except ValueError:
        pass

    service_account_path = os.path.join(os.path.dirname(__file__), "firebase-service-account.json")
    if os.path.exists(service_account_path):
        try:
            with open(service_account_path, encoding="utf-8") as f:
                config = json.load(f)

            if "PASTE_YOUR_PRIVATE_KEY_HERE" in config.get("private_key", ""):
                logger.info("Firebase private key placeholder detected. Using local evidence storage.")
                return

            cred = credentials.Certificate(service_account_path)
            firebase_admin.initialize_app(cred, {
                "storageBucket": f"{config.get('project_id')}.appspot.com"
            })
            logger.info("Firebase initialized successfully.")
        except Exception as e:
            logger.warning(f"Failed to initialize Firebase: {e}. Using local evidence storage.")
    else:
        logger.info("Firebase service account not configured. Using local evidence storage.")


def get_db():
    if not FIREBASE_AVAILABLE:
        return None
    try:
        firebase_admin.get_app()
        return firestore.client()
    except Exception:
        return None


def get_bucket():
    if not FIREBASE_AVAILABLE:
        return None
    try:
        firebase_admin.get_app()
        return storage.bucket()
    except Exception:
        return None
