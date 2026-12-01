from datetime import date
from typing import Optional

from sqlalchemy import CHAR, Integer, String
from sqlalchemy import Enum as SQLEnum
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from civic_lantern.db.models.base import Base, enum_values_callable
from civic_lantern.db.models.enums import CommitteeTypeEnum
from civic_lantern.db.models.mixins import TimestampMixin


class Committee(Base, TimestampMixin):
    __tablename__ = "committees"

    committee_id: Mapped[str] = mapped_column(primary_key=True)
    name: Mapped[Optional[str]]
    affiliated_committee_name: Mapped[Optional[str]]
    candidate_ids: Mapped[Optional[list[str]]] = mapped_column(ARRAY(String))
    sponsor_candidate_ids: Mapped[Optional[list[str]]] = mapped_column(ARRAY(String))

    committee_type: Mapped[Optional[CommitteeTypeEnum]] = mapped_column(
        SQLEnum(
            CommitteeTypeEnum,
            name="committee_type_enum",
            values_callable=enum_values_callable,
        ),
    )
    committee_type_full: Mapped[Optional[str]]

    cycles: Mapped[Optional[list[int]]] = mapped_column(ARRAY(Integer))
    designation: Mapped[Optional[str]] = mapped_column(CHAR(1))
    designation_full: Mapped[Optional[str]]
    filing_frequency: Mapped[Optional[str]] = mapped_column(CHAR(1))

    first_f1_date: Mapped[Optional[date]]
    first_file_date: Mapped[Optional[date]]
    last_f1_date: Mapped[Optional[date]]
    last_file_date: Mapped[Optional[date]]

    organization_type: Mapped[Optional[str]] = mapped_column(CHAR(1))
    organization_type_full: Mapped[Optional[str]]
    party: Mapped[Optional[str]]
    party_full: Mapped[Optional[str]]
    state: Mapped[Optional[str]] = mapped_column(CHAR(2))
    treasurer_name: Mapped[Optional[str]]

    def __repr__(self) -> str:
        return (
            f"<Committee(id='{self.committee_id}', "
            f"name={self.name!r}, type={self.committee_type})>"
        )
