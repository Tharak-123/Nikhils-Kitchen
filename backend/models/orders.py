import uuid
from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field

ORDER_STATUSES = (
    "placed", "accepted", "preparing", "ready",
    "out_for_delivery", "delivered", "rejected", "cancelled",
)

PORTION_SURCHARGES: dict[str, float] = {
    "Regular": 0.0,
    "Jumbo": 80.0,
}

ADDON_PRICES: dict[str, float] = {
    "Burani Raita": 30.0,
    "Extra Mirchi Ka Salan": 35.0,
    "Double Ghee Roast": 45.0,
    "Mint Chutney": 20.0,
}


class OrderItemIn(BaseModel):
    item_id: str
    qty: int = Field(ge=1, le=20)
    spice_level: Optional[int] = Field(default=None, ge=0, le=3)
    variant: Optional[str] = Field(default=None, max_length=40)
    portion: Optional[str] = Field(default=None, max_length=30)
    addons: List[str] = Field(default_factory=list, max_length=8)


class OrderItem(BaseModel):
    item_id: str
    name: str
    price: float
    qty: int
    is_veg: bool = True
    spice_level: Optional[int] = None
    variant: Optional[str] = None
    portion: Optional[str] = None
    addons: List[str] = Field(default_factory=list)


class OrderCreate(BaseModel):
    items: List[OrderItemIn] = Field(min_length=1, max_length=50)
    customer_name: str = Field(min_length=1, max_length=120)
    customer_phone: str = Field(min_length=10, max_length=15)
    address: str = Field(min_length=10, max_length=500)
    note: str = Field(default="", max_length=500)
    payment_method: Literal["cod", "upi"] = "cod"


class Order(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    number: int
    user_id: str
    customer_name: str
    customer_phone: str
    address: str
    note: str = ""
    items: List[OrderItem]
    subtotal: float
    delivery_fee: float
    total: float
    payment_method: str = "cod"
    payment_status: str = "pending"
    status: str = "placed"
    partner_id: Optional[str] = None
    partner_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class OrderStatusIn(BaseModel):
    status: str


class OrderAssignIn(BaseModel):
    partner_id: str


class OrderStats(BaseModel):
    orders_today: int = 0
    revenue_today: float = 0
    pending_count: int = 0
    active_deliveries: int = 0
