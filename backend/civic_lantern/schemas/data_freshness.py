from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class DataFreshness(BaseModel):
    cycle: int
    data_as_of: Optional[datetime]
