from decimal import Decimal
from typing import Optional

from sqlalchemy import ForeignKey, Numeric
from sqlalchemy.orm import Mapped, mapped_column, relationship

from civic_lantern.db.models.base import Base
from civic_lantern.db.models.candidate import Candidate
from civic_lantern.db.models.mixins import TimestampMixin


class InsideTotalsByCandidate(Base, TimestampMixin):
    __tablename__ = "inside_totals_by_candidate"

    candidate_id: Mapped[str] = mapped_column(
        ForeignKey("candidates.candidate_id"), primary_key=True
    )
    cycle: Mapped[int] = mapped_column(primary_key=True)

    receipts: Mapped[Optional[Decimal]] = mapped_column(Numeric(15, 2))
    disbursements: Mapped[Optional[Decimal]] = mapped_column(Numeric(15, 2))

    candidate: Mapped[Candidate] = relationship("Candidate")

    def __repr__(self) -> str:
        return (
            f"<InsideTotalsByCandidate(candidate_id='{self.candidate_id}', "
            f"cycle={self.cycle}, disbursements={self.disbursements})>"
        )
