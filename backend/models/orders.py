import uuid
from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field

ORDER_STATUSES = (
    "placed", "accepted", "preparing", "ready",
    "out_for_delivery", "reached_location", "delivered", "rejected", "cancelled",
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
    whatsapp_number: Optional[str] = Field(default=None, max_length=20)
    whatsapp_bill_opt_in: bool = True
    address: str = Field(min_length=10, max_length=500)
    note: str = Field(default="", max_length=500)
    payment_method: Literal["upi"] = "upi"
    payment_app: Literal["paytm", "gpay", "phonepe", "upi"] = "upi"
    utr: str = Field(min_length=6, max_length=40)
    coupon_code: Optional[str] = Field(default=None, max_length=32)


class Order(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    number: int
    user_id: str
    customer_name: str
    customer_phone: str
    whatsapp_number: Optional[str] = None
    whatsapp_bill_opt_in: bool = True
    address: str
    note: str = ""
    items: List[OrderItem]
    subtotal: float
    discount: float = 0.0
    delivery_fee: float
    platform_fee: float = 10.0
    total: float
    coupon_code: Optional[str] = None
    loyalty_reward_unlocked: Optional[str] = None
    order_sequence_for_user: int = 1
    payment_method: str = "upi"
    payment_app: str = "upi"
    utr: str = ""
    payment_status: str = "pending"
    status: str = "placed"
    partner_id: Optional[str] = None
    partner_name: Optional[str] = None
    partner_phone: Optional[str] = None
    live_location_url: Optional[str] = None
    rider_issue_note: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class OrderStatusIn(BaseModel):
    status: str


class OrderAssignIn(BaseModel):
    partner_id: str


class OrderTrackingIn(BaseModel):
    partner_name: Optional[str] = Field(default=None, max_length=120)
    partner_phone: Optional[str] = Field(default=None, max_length=20)
    live_location_url: Optional[str] = Field(default=None, max_length=500)


class OrderIssueIn(BaseModel):
    issue: str = Field(min_length=2, max_length=200)


class PartnerRegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=10, max_length=20)
    aadhaar_last4: str = Field(default="", max_length=4)
    aadhaar_redacted: str = "[Aadhaar Redacted]"
    vehicle_type: Literal["Bike", "Scooter", "EV"] = "Bike"
    vehicle_reg: str = Field(min_length=4, max_length=32)
    emergency_contact: str = Field(min_length=10, max_length=20)


class OrderPaymentIn(BaseModel):
    payment_status: Literal["pending", "paid"]


class OrderStats(BaseModel):
    orders_today: int = 0
    revenue_today: float = 0
    pending_count: int = 0
    active_deliveries: int = 0


class VoucherOut(BaseModel):
    id: str
    code: str
    title: str
    description: str
    discount_amount: float
    min_order: float
    used: bool = False
    created_at: datetime


class LoyaltySummary(BaseModel):
    completed_orders: int = 0
    cycle_progress: int = 0
    next_is_sixth: bool = False
    vouchers: List[VoucherOut] = Field(default_factory=list)
