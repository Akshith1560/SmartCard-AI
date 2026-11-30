from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import case, delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_admin_user, get_current_user, get_optional_current_user
from app.db.base import get_db
from app.models.audit import InnovationProposal, InnovationProposalVote
from app.models.users import User
from app.schemas.schemas import InnovationProposalCreateRequest, InnovationProposalResponse

router = APIRouter(prefix="/innovation", tags=["SmartCard Innovation Lab"])


def _serialize_proposal(
    proposal: InnovationProposal,
    *,
    has_upvoted: bool = False,
    vote_status: Optional[str] = None,
) -> InnovationProposalResponse:
    base = InnovationProposalResponse.model_validate(proposal)
    return base.model_copy(update={"has_upvoted": has_upvoted, "vote_status": vote_status})


@router.get("/proposals", response_model=list[InnovationProposalResponse])
async def list_innovation_proposals(
    category: Optional[str] = None,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(InnovationProposal).order_by(InnovationProposal.code)
    if category and category.upper() != "ALL":
        stmt = stmt.where(InnovationProposal.category == category)
    res = await db.execute(stmt)
    proposals = list(res.scalars().all())

    voted_ids: set[UUID] = set()
    if current_user and proposals:
        v_res = await db.execute(
            select(InnovationProposalVote.proposal_id).where(
                InnovationProposalVote.user_id == current_user.id
            )
        )
        voted_ids = set(v_res.scalars().all())

    return [
        _serialize_proposal(p, has_upvoted=(p.id in voted_ids))
        for p in proposals
    ]


@router.post("/proposals", response_model=InnovationProposalResponse, status_code=status.HTTP_201_CREATED)
async def create_proposal(
    payload: InnovationProposalCreateRequest,
    admin: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    proposal = InnovationProposal(**payload.model_dump())
    db.add(proposal)
    await db.flush()
    return _serialize_proposal(proposal, has_upvoted=False)


@router.post("/proposals/{proposal_id}/upvote", response_model=InnovationProposalResponse)
async def upvote_proposal(
    proposal_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Idempotent, race-safe upvote bound to the authenticated user account.
    Repeated or concurrent clicks by the same user never double-count.
    """
    exists_res = await db.execute(
        select(InnovationProposal.id).where(InnovationProposal.id == proposal_id)
    )
    if not exists_res.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Proposal not found.")

    recorded_new_vote = False
    try:
        async with db.begin_nested():
            vote = InnovationProposalVote(proposal_id=proposal_id, user_id=current_user.id)
            db.add(vote)
            await db.flush()
        recorded_new_vote = True
    except IntegrityError:
        recorded_new_vote = False

    if recorded_new_vote:
        await db.execute(
            update(InnovationProposal)
            .where(InnovationProposal.id == proposal_id)
            .values(upvotes=InnovationProposal.upvotes + 1)
        )
        await db.flush()

    fresh_res = await db.execute(
        select(InnovationProposal).where(InnovationProposal.id == proposal_id)
    )
    proposal = fresh_res.scalar_one()
    db.expire(proposal, ["upvotes"])
    fresh_res2 = await db.execute(
        select(InnovationProposal).where(InnovationProposal.id == proposal_id)
    )
    proposal = fresh_res2.scalar_one()
    return _serialize_proposal(
        proposal,
        has_upvoted=True,
        vote_status="recorded" if recorded_new_vote else "already_voted",
    )


@router.delete("/proposals/{proposal_id}/upvote", response_model=InnovationProposalResponse)
async def remove_proposal_upvote(
    proposal_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Allow an authenticated voter to withdraw their existing upvote cleanly."""
    exists_res = await db.execute(
        select(InnovationProposal.id).where(InnovationProposal.id == proposal_id)
    )
    if not exists_res.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Proposal not found.")

    del_res = await db.execute(
        delete(InnovationProposalVote).where(
            InnovationProposalVote.proposal_id == proposal_id,
            InnovationProposalVote.user_id == current_user.id,
        )
    )
    removed = (del_res.rowcount or 0) > 0
    if removed:
        await db.execute(
            update(InnovationProposal)
            .where(InnovationProposal.id == proposal_id)
            .values(
                upvotes=case(
                    (InnovationProposal.upvotes > 0, InnovationProposal.upvotes - 1),
                    else_=0,
                )
            )
        )
        await db.flush()

    fresh_res = await db.execute(
        select(InnovationProposal).where(InnovationProposal.id == proposal_id)
    )
    proposal = fresh_res.scalar_one()
    db.expire(proposal, ["upvotes"])
    fresh_res2 = await db.execute(
        select(InnovationProposal).where(InnovationProposal.id == proposal_id)
    )
    proposal = fresh_res2.scalar_one()
    return _serialize_proposal(
        proposal,
        has_upvoted=False,
        vote_status="removed" if removed else "not_voted",
    )
