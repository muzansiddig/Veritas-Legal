from datetime import datetime, timedelta, UTC
from typing import Optional, List, Dict
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
import hashlib
import json
import logging
import os
import secrets
import uuid
from app.core import database, models

_sec_logger = logging.getLogger("veritas.security")

_INSECURE_PLACEHOLDER_HASHES = {
    hashlib.sha256(b"").hexdigest(),
    hashlib.sha256(b"changeme").hexdigest(),
    hashlib.sha256(b"secret").hexdigest(),
    # SHA-256 of the legacy default placeholder so it can never be reused in production
    "2c0e324a46e97c3114f11906965078079e8d354f500f8eb12352f4f05d0217f8",
}


def _resolve_secret_key() -> str:
    configured = (os.getenv("SECRET_KEY") or "").strip()
    env_mode = (os.getenv("ENVIRONMENT") or "").strip().lower()
    configured_hash = hashlib.sha256(configured.encode("utf-8")).hexdigest()
    is_placeholder = (
        not configured
        or configured_hash in _INSECURE_PLACEHOLDER_HASHES
        or configured.startswith("veritas-enterprise-secret")
    )
    if not is_placeholder:
        if env_mode == "production" and len(configured) < 32:
            raise RuntimeError("CRITICAL: Production SECRET_KEY must be at least 32 characters.")
        return configured

    # Fail closed in explicit production deployments with managed PostgreSQL
    if env_mode == "production" and not database.settings.DATABASE_URL.startswith("sqlite"):
        raise RuntimeError(
            "CRITICAL: SECRET_KEY environment variable is required in production. "
            "Refusing to boot with an insecure fallback key."
        )

    # Local dev / unconfigured Vercel preview: never use a public static literal.
    # On Vercel without SECRET_KEY configured yet, derive a deployment-scoped secret
    # from runtime environment entropy so sibling instances within the same deployment
    # validate tokens consistently while logging a loud security warning.
    if os.getenv("VERCEL"):
        _sec_logger.critical(
            "SECURITY WARNING: SECRET_KEY env var is not configured on Vercel. "
            "Set a 64-char random SECRET_KEY in Vercel Project Settings -> Environment Variables."
        )
        runtime_seed = "|".join([
            os.getenv("VERCEL_DEPLOYMENT_ID", ""),
            os.getenv("VERCEL_PROJECT_ID", ""),
            os.getenv("VERCEL_GIT_COMMIT_SHA", ""),
            os.getenv("VERCEL_REGION", ""),
        ])
        return hashlib.sha512(f"veritas-ephemeral:{runtime_seed}".encode("utf-8")).hexdigest()

    return secrets.token_hex(32)


SECRET_KEY = _resolve_secret_key()
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", str(60 * 12)))  # 12 hours
SESSION_COOKIE_NAME = "veritas_session"

# Full Enterprise Role Hierarchy
ALL_ROLES = [
    "Judge",
    "Managing Partner",
    "Lawyer",
    "Legal Assistant",
    "Paralegal",
    "Audit Officer",
    "Admin",
    "Owner",
]

# Granular Role-Based Access Control (RBAC) Matrix per Professional Designation
ROLE_PERMISSIONS: Dict[str, List[str]] = {
    "Judge": [
        "cases:read",
        "cases:create",
        "cases:update",
        "cases:decision_draft",
        "cases:lock",
        "cases:export",
        "evidence:read",
        "evidence:upload",
        "evidence:verify",
        "ai:run",
        "tasks:read",
        "tasks:write",
        "calendar:read",
        "calendar:write",
        "analytics:read",
        "audit:read",
        "audit:verify",
    ],
    "Managing Partner": [
        "cases:read",
        "cases:create",
        "cases:update",
        "cases:lock",
        "cases:export",
        "evidence:read",
        "evidence:upload",
        "evidence:verify",
        "ai:run",
        "tasks:read",
        "tasks:write",
        "calendar:read",
        "calendar:write",
        "billing:read",
        "billing:write",
        "analytics:read",
        "audit:read",
        "audit:verify",
        "admin:read",
        "admin:manage_users",
    ],
    "Lawyer": [
        "cases:read",
        "cases:create",
        "cases:update",
        "cases:export",
        "evidence:read",
        "evidence:upload",
        "ai:run",
        "tasks:read",
        "tasks:write",
        "calendar:read",
        "calendar:write",
        "billing:read",
        "billing:write",
    ],
    "Legal Assistant": [
        "cases:read",
        "cases:export",
        "evidence:read",
        "evidence:upload",
        "ai:run",
        "tasks:read",
        "tasks:write",
        "calendar:read",
        "calendar:write",
    ],
    "Paralegal": [
        "cases:read",
        "cases:export",
        "evidence:read",
        "evidence:upload",
        "ai:run",
        "tasks:read",
        "tasks:write",
        "calendar:read",
        "calendar:write",
    ],
    "Audit Officer": [
        "cases:read",
        "cases:export",
        "evidence:read",
        "ai:read",
        "analytics:read",
        "billing:read",
        "audit:read",
        "audit:verify",
        "admin:read",
    ],
    "Admin": [
        "cases:read",
        "cases:create",
        "cases:update",
        "cases:decision_draft",
        "cases:lock",
        "cases:export",
        "evidence:read",
        "evidence:upload",
        "evidence:verify",
        "ai:run",
        "ai:read",
        "tasks:read",
        "tasks:write",
        "calendar:read",
        "calendar:write",
        "billing:read",
        "billing:write",
        "analytics:read",
        "audit:read",
        "audit:verify",
        "admin:read",
        "admin:manage_users",
    ],
    "Owner": [
        "cases:read",
        "cases:create",
        "cases:update",
        "cases:decision_draft",
        "cases:lock",
        "cases:export",
        "evidence:read",
        "evidence:upload",
        "evidence:verify",
        "ai:run",
        "ai:read",
        "tasks:read",
        "tasks:write",
        "calendar:read",
        "calendar:write",
        "billing:read",
        "billing:write",
        "analytics:read",
        "audit:read",
        "audit:verify",
        "admin:read",
        "admin:manage_users",
    ],
}

PRIVILEGED_ROLES = ["Owner", "Admin", "Judge", "Managing Partner"]
CASE_WRITE_ROLES = ["Owner", "Admin", "Judge", "Managing Partner", "Lawyer"]
EVIDENCE_WRITE_ROLES = ["Owner", "Admin", "Judge", "Managing Partner", "Lawyer", "Paralegal", "Legal Assistant"]

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)


def get_permissions_for_role(role: str) -> List[str]:
    return list(ROLE_PERMISSIONS.get(role, ["cases:read"]))


def has_permission(role: str, permission: str) -> bool:
    perms = ROLE_PERMISSIONS.get(role, [])
    if permission in perms:
        return True
    # ai:run implies ai:read
    if permission == "ai:read" and "ai:run" in perms:
        return True
    return False


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:
        return False


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    now = datetime.now(UTC)
    expire = now + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire, "iat": now, "jti": str(uuid.uuid4())})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def extract_request_token(
    request: Request,
    bearer_token: Optional[str] = Depends(oauth2_scheme),
) -> Optional[str]:
    if bearer_token:
        return bearer_token
    cookie_token = request.cookies.get(SESSION_COOKIE_NAME)
    if cookie_token:
        return cookie_token
    return None


def revoke_token(db: Session, token: str, user_id: Optional[str] = None) -> bool:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        return False
    jti = payload.get("jti")
    if not jti:
        return False
    existing = db.query(models.RevokedToken).filter(models.RevokedToken.jti == jti).first()
    if existing:
        return True
    exp_ts = payload.get("exp")
    exp_dt = datetime.fromtimestamp(exp_ts, tz=UTC) if isinstance(exp_ts, (int, float)) else None
    db.add(models.RevokedToken(jti=jti, user_id=user_id, expires_at=exp_dt))
    db.commit()
    return True


def get_current_user_allow_unlinked(
    token: Optional[str] = Depends(extract_request_token),
    db: Session = Depends(database.get_db),
) -> models.User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not token:
        raise credentials_exception
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        jti: Optional[str] = payload.get("jti")
        if email is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    if jti:
        revoked = db.query(models.RevokedToken).filter(models.RevokedToken.jti == jti).first()
        if revoked is not None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has been revoked. Please sign in again.",
                headers={"WWW-Authenticate": "Bearer"},
            )

    user = db.query(models.User).filter(models.User.email == email).first()
    if user is None or not user.is_active:
        raise credentials_exception
    return user


def get_current_user(
    user: models.User = Depends(get_current_user_allow_unlinked),
) -> models.User:
    if not user.firm_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User not associated with any firm. Complete institutional onboarding first.",
        )
    return user


def require_roles(roles: List[str]):
    def role_checker(current_user: models.User = Depends(get_current_user)):
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role {roles} required. Current role: {current_user.role}",
            )
        return current_user

    return role_checker


def require_permission(permission: str):
    def perm_checker(current_user: models.User = Depends(get_current_user)):
        if not has_permission(current_user.role, permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission '{permission}' denied for designation '{current_user.role}'.",
            )
        return current_user

    return perm_checker


def firm_context(current_user: models.User = Depends(get_current_user)) -> str:
    return current_user.firm_id


def compute_audit_hash(
    user_id: Optional[str],
    firm_id: str,
    action: str,
    table_name: str,
    record_id: str,
    details: Optional[dict],
    previous_row_hash: str,
) -> str:
    details_str = json.dumps(details or {}, sort_keys=True, default=str)
    payload = f"{previous_row_hash}|{user_id or 'SYSTEM'}|{firm_id}|{action}|{table_name}|{record_id}|{details_str}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def log_audit(
    db: Session,
    user_id: Optional[str],
    firm_id: str,
    action: str,
    table_name: str,
    record_id: str,
    details: Optional[dict] = None,
    commit: bool = True,
) -> models.SystemAudit:
    last_entry = (
        db.query(models.SystemAudit)
        .filter(models.SystemAudit.firm_id == firm_id)
        .order_by(models.SystemAudit.timestamp.desc())
        .first()
    )
    previous_row_hash = last_entry.row_hash if last_entry and last_entry.row_hash else "GENESIS"
    row_hash = compute_audit_hash(
        user_id=user_id,
        firm_id=firm_id,
        action=action,
        table_name=table_name,
        record_id=record_id,
        details=details,
        previous_row_hash=previous_row_hash,
    )

    now_ts = datetime.now(UTC)
    if last_entry and last_entry.timestamp:
        last_ts = last_entry.timestamp
        if last_ts.tzinfo is None:
            last_ts = last_ts.replace(tzinfo=UTC)
        if now_ts <= last_ts:
            now_ts = last_ts + timedelta(microseconds=1000)

    audit_entry = models.SystemAudit(
        action=action,
        table_name=table_name,
        record_id=record_id,
        user_id=user_id,
        firm_id=firm_id,
        timestamp=now_ts,
        details=details or {},
        previous_row_hash=previous_row_hash,
        row_hash=row_hash,
    )
    db.add(audit_entry)
    db.flush()
    if commit:
        db.commit()
    return audit_entry


def verify_audit_chain(db: Session, firm_id: str) -> dict:
    entries = (
        db.query(models.SystemAudit)
        .filter(models.SystemAudit.firm_id == firm_id)
        .order_by(models.SystemAudit.timestamp.asc())
        .all()
    )
    if not entries:
        return {
            "verified": True,
            "total_records": 0,
            "tampered_records": [],
            "head_hash": "GENESIS",
        }

    tampered = []
    expected_prev = "GENESIS"
    for idx, entry in enumerate(entries):
        prev_hash = entry.previous_row_hash or "GENESIS"
        recomputed = compute_audit_hash(
            user_id=entry.user_id,
            firm_id=entry.firm_id,
            action=entry.action,
            table_name=entry.table_name,
            record_id=entry.record_id,
            details=entry.details,
            previous_row_hash=prev_hash,
        )
        if recomputed != entry.row_hash or (idx > 0 and prev_hash != expected_prev):
            tampered.append({
                "id": entry.id,
                "action": entry.action,
                "expected_hash": recomputed,
                "stored_hash": entry.row_hash,
            })
        expected_prev = entry.row_hash

    return {
        "verified": len(tampered) == 0,
        "total_records": len(entries),
        "tampered_records": tampered,
        "head_hash": entries[-1].row_hash,
    }
