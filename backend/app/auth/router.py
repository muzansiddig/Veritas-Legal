from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import timedelta
import os
from app.core import database, models, security as auth, seed
from . import schemas

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_session_cookie(response: Response, token: str):
    is_secure = bool(os.getenv("VERCEL") or os.getenv("ENVIRONMENT") == "production")
    response.set_cookie(
        key=auth.SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=is_secure,
        samesite="lax",
        max_age=auth.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )


def _serialize_user(user: models.User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "role": user.role,
        "firm_id": user.firm_id,
        "is_active": user.is_active,
        "created_at": user.created_at,
        "firm": user.firm,
        "permissions": auth.get_permissions_for_role(user.role),
    }


@router.post("/signup", response_model=schemas.User)
def signup(user: schemas.UserCreate, db: Session = Depends(database.get_db)):
    if len(user.password or "") < 6:
        raise HTTPException(status_code=422, detail="Password must be at least 6 characters long.")
    if user.role not in auth.ALL_ROLES:
        raise HTTPException(status_code=422, detail=f"Invalid role '{user.role}'. Allowed: {auth.ALL_ROLES}")
    if not user.first_name.strip() or not user.last_name.strip():
        raise HTTPException(status_code=422, detail="First name and last name are required.")

    normalized_email = user.email.strip().lower()
    db_user = db.query(models.User).filter(models.User.email == normalized_email).first()
    if db_user:
        raise HTTPException(status_code=409, detail="Email already registered")

    firm_name = (user.firm_name or f"{user.last_name.strip()} Legal Chambers").strip()
    firm = models.Firm(
        name=firm_name,
        jurisdiction="Federal Judicial District",
        timezone="UTC",
        currency="USD",
        practice_areas=["Litigation", "Corporate Law", "Evidence Intelligence"],
        employee_counts={user.role.lower(): 1},
    )
    db.add(firm)
    db.flush()

    hashed_password = auth.get_password_hash(user.password)
    new_user = models.User(
        email=normalized_email,
        hashed_password=hashed_password,
        first_name=user.first_name.strip(),
        last_name=user.last_name.strip(),
        role=user.role,
        firm_id=firm.id,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    auth.log_audit(
        db,
        new_user.id,
        firm.id,
        "REGISTER_CREDENTIALS",
        "users",
        new_user.id,
        {"email": new_user.email, "role": new_user.role, "firm": firm.name},
    )
    return _serialize_user(new_user)


@router.post("/login", response_model=schemas.Token)
def login(
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(database.get_db),
):
    normalized_email = (form_data.username or "").strip().lower()
    user = db.query(models.User).filter(models.User.email == normalized_email).first()
    if not user or not auth.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect institutional email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Contact System Administrator.",
        )

    access_token_expires = timedelta(minutes=auth.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = auth.create_access_token(
        data={"sub": user.email, "role": user.role, "firm_id": user.firm_id},
        expires_delta=access_token_expires,
    )
    _set_session_cookie(response, access_token)

    if user.firm_id:
        auth.log_audit(
            db,
            user.id,
            user.firm_id,
            "USER_LOGIN",
            "users",
            user.id,
            {"email": user.email, "role": user.role},
        )

    return {"access_token": access_token, "token_type": "bearer", "user": _serialize_user(user)}


DEMO_PERSONA_EMAILS = {
    "judge": "judge@court.gov",
    "managing_partner": "counsel@sterlinglaw.com",
    "lawyer": "lawyer@sterlinglaw.com",
    "legal_assistant": "assistant@sterlinglaw.com",
    "audit_officer": "audit@court.gov",
    "admin": "admin@veritas.gov",
}


@router.post("/demo-login", response_model=schemas.Token)
def demo_workspace_login(
    response: Response,
    persona: str = "judge",
    db: Session = Depends(database.get_db),
):
    """
    One-click access to the live database-backed Demo Workspace populated with
    both Arabic & English sample data across all 6 Professional Designations.
    """
    seed.seed_initial_data()
    seed.ensure_demo_personas(db)
    email = DEMO_PERSONA_EMAILS.get(persona.lower(), "judge@court.gov")
    user = db.query(models.User).filter(models.User.email == email).first()
    if not user:
        raise HTTPException(status_code=500, detail="Demo workspace failed to initialize.")

    access_token = auth.create_access_token(
        data={"sub": user.email, "role": user.role, "firm_id": user.firm_id},
        expires_delta=timedelta(minutes=auth.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    _set_session_cookie(response, access_token)

    auth.log_audit(
        db,
        user.id,
        user.firm_id,
        "DEMO_WORKSPACE_ACCESS",
        "users",
        user.id,
        {"persona": persona, "email": user.email, "role": user.role},
    )
    return {"access_token": access_token, "token_type": "bearer", "user": _serialize_user(user)}


@router.post("/logout")
def logout(
    response: Response,
    token: str = Depends(auth.extract_request_token),
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user_allow_unlinked),
):
    """Revokes the active JWT server-side (by jti) and clears the HttpOnly session cookie."""
    if token:
        auth.revoke_token(db, token, user_id=current_user.id)
    response.delete_cookie(key=auth.SESSION_COOKIE_NAME, path="/")
    if current_user.firm_id:
        auth.log_audit(
            db,
            current_user.id,
            current_user.firm_id,
            "USER_LOGOUT",
            "users",
            current_user.id,
            {"email": current_user.email},
        )
    return {"status": "revoked"}


@router.get("/me", response_model=schemas.User)
def get_me(current_user: models.User = Depends(auth.get_current_user_allow_unlinked)):
    return _serialize_user(current_user)


@router.post("/setup-firm", response_model=schemas.Firm)
def setup_firm(
    firm: schemas.FirmCreate,
    db: Session = Depends(database.get_db),
):
    db_firm = models.Firm(
        name=firm.name,
        jurisdiction=firm.jurisdiction,
        timezone=firm.timezone,
        currency=firm.currency,
        practice_areas=firm.practice_areas,
        employee_counts=firm.employee_counts,
    )
    db.add(db_firm)
    db.commit()
    db.refresh(db_firm)
    return db_firm


@router.put("/firm", response_model=schemas.Firm)
def update_my_firm(
    firm_update: schemas.FirmCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user_allow_unlinked),
):
    if current_user.firm_id:
        db_firm = db.query(models.Firm).filter(models.Firm.id == current_user.firm_id).first()
    else:
        db_firm = None

    if not db_firm:
        db_firm = models.Firm(
            name=firm_update.name,
            jurisdiction=firm_update.jurisdiction,
            timezone=firm_update.timezone,
            currency=firm_update.currency,
            practice_areas=firm_update.practice_areas,
            employee_counts=firm_update.employee_counts,
        )
        db.add(db_firm)
        db.flush()
        current_user.firm_id = db_firm.id
    else:
        db_firm.name = firm_update.name
        db_firm.jurisdiction = firm_update.jurisdiction
        db_firm.timezone = firm_update.timezone
        db_firm.currency = firm_update.currency
        db_firm.practice_areas = firm_update.practice_areas
        db_firm.employee_counts = firm_update.employee_counts

    db.commit()
    db.refresh(db_firm)

    auth.log_audit(
        db,
        current_user.id,
        db_firm.id,
        "UPDATE_FIRM_CONFIG",
        "firms",
        db_firm.id,
        {"name": db_firm.name, "jurisdiction": db_firm.jurisdiction},
    )
    return db_firm
