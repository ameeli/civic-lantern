from decimal import Decimal
from typing import Optional

from sqlalchemy import Numeric
from sqlalchemy.orm import Mapped, mapped_column

from civic_lantern.db.models.base import ViewBase


class MvCandidateSpendingSummary(ViewBase):
    """Read-only SQLAlchemy model for the mv_candidate_spending_summary view.

    Inherits from ViewBase (not Base) so it is excluded from Alembic autogenerate
    and integration test create_all/drop_all.

    Sources: inside_totals_by_candidate + schedule_e_totals_by_candidate.
    """

    __tablename__ = "mv_candidate_spending_summary"

    candidate_id: Mapped[str] = mapped_column(primary_key=True)
    cycle: Mapped[int] = mapped_column(primary_key=True)

    inside_receipts: Mapped[Optional[Decimal]] = mapped_column(Numeric(15, 2))
    inside_disbursements: Mapped[Optional[Decimal]] = mapped_column(Numeric(15, 2))
    outside_support: Mapped[Optional[Decimal]] = mapped_column(Numeric(15, 2))
    outside_oppose: Mapped[Optional[Decimal]] = mapped_column(Numeric(15, 2))
    influence_ratio: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2))
    vulnerability_factor: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2))

    def __repr__(self) -> str:
        return (
            f"<MvCandidateSpendingSummary(candidate_id='{self.candidate_id}', "
            f"cycle={self.cycle}, ratio={self.influence_ratio})>"
        )
