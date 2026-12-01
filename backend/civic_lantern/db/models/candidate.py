from datetime import date, datetime
from typing import Optional

from sqlalchemy import CHAR, DateTime, Index, Integer
from sqlalchemy import Enum as SQLEnum
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from civic_lantern.db.models.base import Base, enum_values_callable
from civic_lantern.db.models.enums import OfficeTypeEnum
from civic_lantern.db.models.mixins import TimestampMixin


class Candidate(Base, TimestampMixin):
    __tablename__ = "candidates"
    __table_args__ = (
        Index("idx_candidates_state_office", "state", "office"),
        Index("idx_candidates_cycles", "cycles", postgresql_using="gin"),
    )

    candidate_id: Mapped[str] = mapped_column(primary_key=True)
    name: Mapped[str]

    office: Mapped[Optional[OfficeTypeEnum]] = mapped_column(
        SQLEnum(
            OfficeTypeEnum,
            name="office_enum",
            values_callable=enum_values_callable,
        ),
    )

    party: Mapped[Optional[str]]
    party_full: Mapped[Optional[str]]

    state: Mapped[Optional[str]] = mapped_column(CHAR(2))
    district: Mapped[Optional[str]] = mapped_column(CHAR(2))

    incumbent_challenge: Mapped[Optional[str]] = mapped_column(CHAR(1))
    incumbent_challenge_full: Mapped[Optional[str]]

    candidate_status: Mapped[Optional[str]] = mapped_column(CHAR(1))
    active_through: Mapped[Optional[int]]

    cycles: Mapped[Optional[list[int]]] = mapped_column(ARRAY(Integer))
    election_years: Mapped[Optional[list[int]]] = mapped_column(ARRAY(Integer))

    federal_funds_flag: Mapped[Optional[bool]]
    has_raised_funds: Mapped[Optional[bool]]

    first_file_date: Mapped[Optional[date]]
    last_f2_date: Mapped[Optional[date]]
    last_file_date: Mapped[Optional[date]]
    load_date: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
