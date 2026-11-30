from fastapi import APIRouter, Depends, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.core.dependencies import get_current_user
from app.core.security import create_access_token
from app.core.rate_limit import login_limiter, register_limiter, client_ip
from app.models.user import User
from app.services.auth_service import AuthService
from app.schemas.user import UserCreate, UserRead
from app.schemas.token import Token

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
async def register(data: UserCreate, request: Request, db: AsyncSession = Depends(get_db)):
    register_limiter.check(client_ip(request))
    return await AuthService(db).register(data)


@router.post("/login", response_model=Token)
async def login(request: Request, form: OAuth2PasswordRequestForm = Depends(), db: AsyncSession = Depends(get_db)):
    # OAuth2 uses 'username' by convention; the frontend sends the email in that field
    key = f"{client_ip(request)}:{form.username.lower()}"
    login_limiter.check(key)
    token = await AuthService(db).login(form.username, form.password)
    login_limiter.reset(key)
    return token


@router.post("/refresh", response_model=Token)
async def refresh(current_user: User = Depends(get_current_user)):
    # Sliding session: a still-valid token can be exchanged for a fresh one
    return Token(access_token=create_access_token(current_user.id))


@router.get("/me", response_model=UserRead)
async def me(current_user: User = Depends(get_current_user)):
    return current_user
