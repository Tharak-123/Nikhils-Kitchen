from pydantic import BaseModel, Field


class KitchenSettings(BaseModel):
    id: str = "kitchen"
    kitchen_name: str = "Nikhil's Cloud Kitchen"
    tagline: str = "Quality Matters... · Nikhil's Signature Biryani @ ₹99"
    kitchen_whatsapp: str = "918309355542"
    admin_phone: str = "8309355542"
    support_phone: str = "7337331372"
    upi_id: str = "paytm.s2flwsl@pty"
    upi_name: str = "Nikhil's Cloud Kitchen"
    delivery_fee: float = Field(default=25, ge=0)
    per_km_fee: float = Field(default=10, ge=0)
    free_km_limit: float = Field(default=2.0, ge=0)
    origin_lat: float = 14.7502
    origin_lng: float = 78.5481
    platform_fee: float = Field(default=10.0, ge=0)
    free_delivery_above: float = Field(default=0, ge=0)
    kitchen_open: bool = True
    busy_mode: bool = False
    daily_revenue_target: float = Field(default=15000, ge=0)
    address: str = "Nikhil's Cloud Kitchen · Official Location"
    location_url: str = "https://share.google/JrNNjrVAwGdCE7Rrx"
    eta_minutes: int = Field(default=35, ge=5, le=180)


class SettingsUpdate(BaseModel):
    kitchen_name: str | None = Field(default=None, min_length=1, max_length=120)
    tagline: str | None = Field(default=None, max_length=240)
    kitchen_whatsapp: str | None = Field(default=None, max_length=20)
    admin_phone: str | None = Field(default=None, max_length=20)
    support_phone: str | None = Field(default=None, max_length=20)
    upi_id: str | None = Field(default=None, max_length=120)
    upi_name: str | None = Field(default=None, max_length=120)
    delivery_fee: float | None = Field(default=None, ge=0)
    per_km_fee: float | None = Field(default=None, ge=0)
    free_km_limit: float | None = Field(default=None, ge=0)
    origin_lat: float | None = None
    origin_lng: float | None = None
    platform_fee: float | None = Field(default=None, ge=0)
    free_delivery_above: float | None = Field(default=None, ge=0)
    kitchen_open: bool | None = None
    busy_mode: bool | None = None
    daily_revenue_target: float | None = Field(default=None, ge=0)
    address: str | None = Field(default=None, max_length=300)
    location_url: str | None = Field(default=None, max_length=300)
    eta_minutes: int | None = Field(default=None, ge=5, le=180)
