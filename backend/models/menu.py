import uuid
from typing import List

from pydantic import BaseModel, Field


class MenuVariant(BaseModel):
    label: str = Field(min_length=1, max_length=40)
    price: float = Field(gt=0)


class MenuItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: str = ""
    price: float
    category: str
    image_url: str = ""
    video_url: str = ""
    image_audited: bool = False
    audit_note: str = ""
    is_veg: bool = True
    is_available: bool = True
    is_special: bool = False
    spice_level: int = Field(default=1, ge=0, le=3)
    variants: List[MenuVariant] = Field(default_factory=list)


class MenuItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=400)
    price: float = Field(gt=0)
    category: str = Field(min_length=1, max_length=60)
    image_url: str = ""
    video_url: str = ""
    image_audited: bool = False
    audit_note: str = Field(default="", max_length=240)
    is_veg: bool = True
    is_available: bool = True
    is_special: bool = False
    spice_level: int = Field(default=1, ge=0, le=3)
    variants: List[MenuVariant] = Field(default_factory=list)


class MenuItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=400)
    price: float | None = Field(default=None, gt=0)
    category: str | None = Field(default=None, min_length=1, max_length=60)
    image_url: str | None = None
    video_url: str | None = None
    image_audited: bool | None = None
    audit_note: str | None = Field(default=None, max_length=240)
    is_veg: bool | None = None
    is_available: bool | None = None
    is_special: bool | None = None
    spice_level: int | None = Field(default=None, ge=0, le=3)
    variants: List[MenuVariant] | None = None
