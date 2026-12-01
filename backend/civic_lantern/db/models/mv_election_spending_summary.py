from decimal import Decimal
from typing import Optional

from sqlalchemy import Numeric
from sqlalchemy.orm import Mapped, mapped_column

from civic_lantern.db.models.base import ViewBase


class MvElectionSpendingSummary(ViewBase):
    """Read-only SQLAlchemy model for the mv_election_spending_summary view.

    Inherits from ViewBase (not Base) so it is excluded from Alembic autogenerate
    and integration test create_all/drop_all.
    """

    __tablename__ = "mv_election_spending_summary"

    cycle: Mapped[int] = mapped_column(primary_key=True)
    candidate_count: Mapped[Optional[int]]
    total_inside_receipts: Mapped[Optional[Decimal]] = mapped_column(Numeric(15, 2))
    total_inside_disbursements: Mapped[Optional[Decimal]] = mapped_column(
        Numeric(15, 2)
    )
    total_outside_support: Mapped[Optional[Decimal]] = mapped_column(Numeric(15, 2))
    total_outside_oppose: Mapped[Optional[Decimal]] = mapped_column(Numeric(15, 2))
    global_influence_ratio: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2))

    def __repr__(self) -> str:
        return (
            f"<MvElectionSpendingSummary(cycle={self.cycle}, "
            f"ratio={self.global_influence_ratio})>"
        )
