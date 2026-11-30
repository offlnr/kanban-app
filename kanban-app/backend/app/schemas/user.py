from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator

# ~1.5 MB image encoded as a base64 data URL
MAX_AVATAR_URL_LENGTH = 2_100_000


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    full_name: str = Field(min_length=1, max_length=255)


class UserUpdate(BaseModel):
    full_name: str | None = Field(None, min_length=1, max_length=255)
    bio: str | None = Field(None, max_length=500)
    avatar_url: str | None = Field(None, max_length=MAX_AVATAR_URL_LENGTH)
    current_password: str | None = None
    new_password: str | None = Field(None, min_length=8)

    @field_validator("avatar_url")
    @classmethod
    def avatar_must_be_image(cls, v: str | None) -> str | None:
        if v is not None and not v.startswith(("data:image/", "https://")):
            raise ValueError("avatar_url must be an image data URL or an https URL")
        return v


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    full_name: str
    bio: str | None
    avatar_url: str | None
    created_at: datetime


class UserPublic(BaseModel):
    """Minimal profile exposed to other users (e.g. when inviting by email)."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    full_name: str
    avatar_url: str | None
