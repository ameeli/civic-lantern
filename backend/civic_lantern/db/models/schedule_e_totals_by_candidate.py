from decimal import Decimal
from typing import Optional

from sqlalchemy import Enum as SQLEnum
from sqlalchemy import ForeignKey, Numeric
from sqlalchemy.orm import Mapped, mapped_column, relationship

from civic_lantern.db.models.base import Base, enum_values_callable
from civic_lantern.db.models.candidate import Candidate
from civic_lantern.db.models.enums import SupportOpposeEnum
from civic_lantern.db.models.mixins import TimestampMixin


class ScheduleETotalsByCandidate(Base, TimestampMixin):
    __tablename__ = "schedule_e_totals_by_candidate"

    candidate_id: Mapped[str] = mapped_column(
        ForeignKey("candidates.candidate_id"), primary_key=True
    )
    cycle: Mapped[int] = mapped_column(primary_key=True)
    support_oppose_indicator: Mapped[SupportOpposeEnum] = mapped_column(
        SQLEnum(
            SupportOpposeEnum,
            name="support_oppose_enum",
            values_callable=enum_values_callable,
        ),
        primary_key=True,
    )

    total: Mapped[Optional[Decimal]] = mapped_column(Numeric(14, 2))

    candidate: Mapped[Candidate] = relationship("Candidate")

    def __repr__(self) -> str:
        return (
            f"<ScheduleETotalsByCandidate("
            f"candidate_id='{self.candidate_id}', "
            f"cycle={self.cycle}, "
            f"indicator={self.support_oppose_indicator}, "
            f"total={self.total})>"
        )
