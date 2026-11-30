from datetime import date
from decimal import Decimal

from sqlalchemy import select

from app.models.account import Account
from app.models.account_equity_snapshot import AccountEquitySnapshot
from app.models.user import User


def test_performance_summary_returns_latest_snapshot(client, test_db, run_async, auth_headers) -> None:
    """绩效摘要接口应返回当前用户最新账户快照。"""
    async def _seed_data() -> None:
        async with test_db() as db:
            user = (await db.execute(select(User).where(User.username.like("test_%")))).scalars().first()
            account = Account(
                user_id=user.id,
                total_assets=Decimal("1020000.0000"),
                available_cash=Decimal("500000.0000"),
                frozen_cash=Decimal("0.0000"),
                market_value=Decimal("520000.0000"),
                initial_capital=Decimal("1000000.0000"),
                total_profit_loss=Decimal("20000.0000"),
                total_trades=3,
            )
            db.add(account)
            await db.flush()
            db.add(
                AccountEquitySnapshot(
                    user_id=user.id,
                    account_id=account.account_id,
                    snapshot_date=date(2026, 5, 22),
                    total_assets=Decimal("1020000.0000"),
                    available_cash=Decimal("500000.0000"),
                    market_value=Decimal("520000.0000"),
                    position_count=2,
                    daily_return=Decimal("0.01000000"),
                    cumulative_return=Decimal("0.02000000"),
                    benchmark_code="000300.SH",
                    benchmark_close=Decimal("4040.000000"),
                    benchmark_daily_return=Decimal("0.00500000"),
                    benchmark_cumulative_return=Decimal("0.01000000"),
                    excess_return=Decimal("0.01000000"),
                    max_drawdown=Decimal("-0.03000000"),
                )
            )
            await db.commit()

    run_async(_seed_data())

    response = client.get("/api/v1/performance/summary", headers=auth_headers)

    assert response.status_code == 200
    data = response.json()
    assert "total_assets" not in data
    assert data["available_cash"] == 500000.0
    assert data["market_value"] == 520000.0
    assert data["position_count"] == 2
    assert data["cumulative_return"] == 0.02
    assert data["benchmark_cumulative_return"] == 0.01
    assert data["excess_return"] == 0.01
    assert data["max_drawdown"] == -0.03
    assert data["total_trades"] == 3
    assert data["snapshot_date"] == "2026-05-22"


def test_performance_equity_curve_returns_snapshots(client, test_db, run_async, auth_headers) -> None:
    """净值曲线接口应按日期返回账户和基准曲线。"""
    async def _seed_data() -> None:
        async with test_db() as db:
            user = (await db.execute(select(User).where(User.username.like("test_%")))).scalars().first()
            account = Account(
                user_id=user.id,
                total_assets=Decimal("1020000.0000"),
                available_cash=Decimal("500000.0000"),
                frozen_cash=Decimal("0.0000"),
                market_value=Decimal("520000.0000"),
                initial_capital=Decimal("1000000.0000"),
                total_profit_loss=Decimal("20000.0000"),
                total_trades=3,
            )
            db.add(account)
            await db.flush()
            for snapshot_day, cumulative, benchmark in [
                (date(2026, 5, 21), Decimal("0.01000000"), Decimal("0.00500000")),
                (date(2026, 5, 22), Decimal("0.02000000"), Decimal("0.01000000")),
            ]:
                db.add(
                    AccountEquitySnapshot(
                        user_id=user.id,
                        account_id=account.account_id,
                        snapshot_date=snapshot_day,
                        total_assets=Decimal("1000000.0000") * (Decimal("1") + cumulative),
                        available_cash=Decimal("500000.0000"),
                        market_value=Decimal("500000.0000"),
                        position_count=2,
                        daily_return=Decimal("0.01000000"),
                        cumulative_return=cumulative,
                        benchmark_code="000300.SH",
                        benchmark_close=Decimal("4000.000000"),
                        benchmark_daily_return=Decimal("0.00500000"),
                        benchmark_cumulative_return=benchmark,
                        excess_return=cumulative - benchmark,
                        max_drawdown=Decimal("0.00000000"),
                    )
                )
            await db.commit()

    run_async(_seed_data())

    response = client.get("/api/v1/performance/equity-curve", headers=auth_headers)

    assert response.status_code == 200
    data = response.json()
    assert data["benchmark_code"] == "000300.SH"
    assert [item["snapshot_date"] for item in data["items"]] == ["2026-05-21", "2026-05-22"]
    assert all("total_assets" not in item for item in data["items"])
    assert data["items"][0]["cumulative_return"] == 0.01
    assert data["items"][1]["benchmark_cumulative_return"] == 0.01

    filtered_response = client.get(
        "/api/v1/performance/equity-curve?start_date=2026-05-22&end_date=2026-05-22",
        headers=auth_headers,
    )

    assert filtered_response.status_code == 200
    assert [item["snapshot_date"] for item in filtered_response.json()["items"]] == ["2026-05-22"]


def test_performance_history_returns_paginated_snapshots_in_desc_order(
    client, test_db, run_async, auth_headers
) -> None:
    """历史快照接口应按日期倒序分页返回。"""
    async def _seed_data() -> None:
        async with test_db() as db:
            user = (await db.execute(select(User).where(User.username.like("test_%")))).scalars().first()
            account = Account(
                user_id=user.id,
                total_assets=Decimal("1020000.0000"),
                available_cash=Decimal("500000.0000"),
                frozen_cash=Decimal("0.0000"),
                market_value=Decimal("520000.0000"),
                initial_capital=Decimal("1000000.0000"),
                total_profit_loss=Decimal("20000.0000"),
                total_trades=3,
            )
            db.add(account)
            await db.flush()
            for snapshot_day in [date(2026, 5, 20), date(2026, 5, 21), date(2026, 5, 22)]:
                db.add(
                    AccountEquitySnapshot(
                        user_id=user.id,
                        account_id=account.account_id,
                        snapshot_date=snapshot_day,
                        total_assets=Decimal("1020000.0000"),
                        available_cash=Decimal("500000.0000"),
                        market_value=Decimal("520000.0000"),
                        position_count=2,
                        daily_return=Decimal("0.01000000"),
                        cumulative_return=Decimal("0.02000000"),
                        benchmark_code="000300.SH",
                        benchmark_close=Decimal("4040.000000"),
                        benchmark_daily_return=Decimal("0.00500000"),
                        benchmark_cumulative_return=Decimal("0.01000000"),
                        excess_return=Decimal("0.01000000"),
                        max_drawdown=Decimal("-0.03000000"),
                    )
                )
            await db.commit()

    run_async(_seed_data())

    first_response = client.get("/api/v1/performance/history?page=1&page_size=2", headers=auth_headers)

    assert first_response.status_code == 200
    first_data = first_response.json()
    assert first_data["benchmark_code"] == "000300.SH"
    assert first_data["total"] == 3
    assert first_data["page"] == 1
    assert first_data["page_size"] == 2
    assert [item["snapshot_date"] for item in first_data["items"]] == ["2026-05-22", "2026-05-21"]

    second_response = client.get("/api/v1/performance/history?page=2&page_size=2", headers=auth_headers)

    assert second_response.status_code == 200
    second_data = second_response.json()
    assert second_data["total"] == 3
    assert [item["snapshot_date"] for item in second_data["items"]] == ["2026-05-20"]

    filtered_response = client.get(
        "/api/v1/performance/history?start_date=2026-05-21&end_date=2026-05-22&page=1&page_size=10",
        headers=auth_headers,
    )

    assert filtered_response.status_code == 200
    filtered_data = filtered_response.json()
    assert filtered_data["total"] == 2
    assert [item["snapshot_date"] for item in filtered_data["items"]] == ["2026-05-22", "2026-05-21"]

    invalid_response = client.get("/api/v1/performance/history?page_size=101", headers=auth_headers)

    assert invalid_response.status_code == 422
