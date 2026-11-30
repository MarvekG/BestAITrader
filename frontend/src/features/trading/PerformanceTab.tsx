import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Card, Col, DatePicker, Empty, Row, Spin, Statistic, Table, theme } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { SyncOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useFeedback } from '../../hooks/useFeedback';

import {
  EquityCurveItem,
  EquityCurveResponse,
  EquityHistoryResponse,
  PerformanceSummary,
  performanceApi,
} from '../../api/performance';
import { echarts, type ECharts } from '../market/echartsCore';

const formatPercent = (value: number | null | undefined) => {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return '-';
  }
  const percentage = value * 100;
  return `${percentage > 0 ? '+' : ''}${percentage.toFixed(2)}%`;
};

const getReturnColor = (value: number | null | undefined) => {
  if (typeof value !== 'number' || Number.isNaN(value) || value === 0) {
    return undefined;
  }
  return value > 0 ? '#cf1322' : '#3f8600';
};

export const PerformanceTab: React.FC = () => {
  const { t } = useTranslation();
  const message = useFeedback();
  const { token } = theme.useToken();
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<ECharts | null>(null);
  const [loading, setLoading] = useState(false);
  const [curveLoading, setCurveLoading] = useState(false);
  const [summary, setSummary] = useState<PerformanceSummary | null>(null);
  const [curve, setCurve] = useState<EquityCurveResponse | null>(null);
  const [curveRange, setCurveRange] = useState<[Dayjs, Dayjs]>([
    dayjs().subtract(6, 'month'),
    dayjs(),
  ]);
  const [history, setHistory] = useState<EquityHistoryResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(10);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      setSummary(await performanceApi.getSummary());
    } catch (error) {
      console.error('Failed to load performance summary:', error);
      message.error(t('trading_center.performance.load_failed'));
    } finally {
      setLoading(false);
    }
  }, [message, t]);

  const loadCurve = useCallback(async (range: [Dayjs, Dayjs]) => {
    setCurveLoading(true);
    try {
      setCurve(await performanceApi.getEquityCurve({
        start_date: range[0].format('YYYY-MM-DD'),
        end_date: range[1].format('YYYY-MM-DD'),
      }));
    } catch (error) {
      console.error('Failed to load performance curve:', error);
      message.error(t('trading_center.performance.load_failed'));
    } finally {
      setCurveLoading(false);
    }
  }, [message, t]);

  const loadHistory = useCallback(async (page: number, pageSize: number) => {
    setHistoryLoading(true);
    try {
      setHistory(await performanceApi.getHistory({ page, page_size: pageSize }));
    } catch (error) {
      console.error('Failed to load performance history:', error);
      message.error(t('trading_center.performance.load_failed'));
    } finally {
      setHistoryLoading(false);
    }
  }, [message, t]);

  useEffect(() => {
    setHistoryPage(1);
    setHistoryPageSize(10);
    void loadSummary();
    void loadHistory(1, 10);
  }, [loadHistory, loadSummary]);

  useEffect(() => {
    void loadCurve(curveRange);
  }, [curveRange, loadCurve]);

  useEffect(() => {
    if (!chartRef.current || !curve?.items.length) {
      chartInstance.current?.dispose();
      chartInstance.current = null;
      return;
    }

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }

    chartInstance.current.setOption({
      color: ['#1677ff', '#faad14'],
      tooltip: {
        trigger: 'axis',
        valueFormatter: (value: number) => formatPercent(value),
      },
      legend: {
        top: 0,
        data: [
          t('trading_center.performance.account_curve'),
          t('trading_center.performance.benchmark_curve', { benchmark: curve.benchmark_code }),
        ],
        textStyle: { color: token.colorText },
      },
      grid: { left: 48, right: 24, top: 48, bottom: 68 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: curve.items.map((item) => item.snapshot_date),
        axisLabel: { color: token.colorTextSecondary },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          color: token.colorTextSecondary,
          formatter: (value: number) => `${(value * 100).toFixed(0)}%`,
        },
        splitLine: { lineStyle: { color: token.colorBorderSecondary } },
      },
      dataZoom: [
        { type: 'inside', start: 0, end: 100 },
        {
          type: 'slider',
          height: 20,
          bottom: 8,
          start: 0,
          end: 100,
          borderColor: token.colorBorderSecondary,
          fillerColor: token.colorPrimaryBg,
          handleStyle: { color: token.colorPrimary },
          textStyle: { color: token.colorTextSecondary },
        },
      ],
      series: [
        {
          name: t('trading_center.performance.account_curve'),
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: curve.items.map((item) => item.cumulative_return),
        },
        {
          name: t('trading_center.performance.benchmark_curve', { benchmark: curve.benchmark_code }),
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: curve.items.map((item) => item.benchmark_cumulative_return),
        },
      ],
    });

    const handleResize = () => chartInstance.current?.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [
    curve,
    t,
    token.colorBorderSecondary,
    token.colorPrimary,
    token.colorPrimaryBg,
    token.colorText,
    token.colorTextSecondary,
  ]);

  useEffect(() => () => {
    chartInstance.current?.dispose();
    chartInstance.current = null;
  }, []);

  const columns = [
    {
      title: t('trading_center.performance.columns.date'),
      dataIndex: 'snapshot_date',
      key: 'snapshot_date',
    },
    {
      title: t('trading_center.performance.columns.daily_return'),
      dataIndex: 'daily_return',
      key: 'daily_return',
      render: (value: number | null) => <span style={{ color: getReturnColor(value) }}>{formatPercent(value)}</span>,
    },
    {
      title: t('trading_center.performance.columns.cumulative_return'),
      dataIndex: 'cumulative_return',
      key: 'cumulative_return',
      render: (value: number | null) => <span style={{ color: getReturnColor(value) }}>{formatPercent(value)}</span>,
    },
    {
      title: t('trading_center.performance.columns.benchmark_return'),
      dataIndex: 'benchmark_cumulative_return',
      key: 'benchmark_cumulative_return',
      render: (value: number | null) => <span style={{ color: getReturnColor(value) }}>{formatPercent(value)}</span>,
    },
    {
      title: t('trading_center.performance.columns.excess_return'),
      dataIndex: 'excess_return',
      key: 'excess_return',
      render: (value: number | null) => <span style={{ color: getReturnColor(value) }}>{formatPercent(value)}</span>,
    },
    {
      title: t('trading_center.performance.columns.max_drawdown'),
      dataIndex: 'max_drawdown',
      key: 'max_drawdown',
      render: (value: number | null) => <span style={{ color: getReturnColor(value) }}>{formatPercent(value)}</span>,
    },
  ];

  const items: EquityCurveItem[] = curve?.items ?? [];
  const historyItems: EquityCurveItem[] = history?.items ?? [];
  const rangePresets: { label: string; value: [Dayjs, Dayjs] }[] = [
    { label: t('trading_center.performance.range.last_month'), value: [dayjs().subtract(1, 'month'), dayjs()] },
    { label: t('trading_center.performance.range.last_3_months'), value: [dayjs().subtract(3, 'month'), dayjs()] },
    { label: t('trading_center.performance.range.last_6_months'), value: [dayjs().subtract(6, 'month'), dayjs()] },
    { label: t('trading_center.performance.range.last_year'), value: [dayjs().subtract(1, 'year'), dayjs()] },
  ];

  return (
    <Spin spinning={loading}>
      <div className="flex flex-col gap-6">
        <div className="flex justify-end">
          <Button
            icon={<SyncOutlined />}
            loading={loading || curveLoading}
            onClick={() => {
              void loadSummary();
              void loadCurve(curveRange);
              void loadHistory(historyPage, historyPageSize);
            }}
          >
            {t('trading_center.refresh')}
          </Button>
        </div>

        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title={t('trading_center.performance.cumulative_return')}
                value={formatPercent(summary?.cumulative_return)}
                valueStyle={{ color: getReturnColor(summary?.cumulative_return) }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title={t('trading_center.performance.benchmark_return')}
                value={formatPercent(summary?.benchmark_cumulative_return)}
                valueStyle={{ color: getReturnColor(summary?.benchmark_cumulative_return) }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title={t('trading_center.performance.excess_return')}
                value={formatPercent(summary?.excess_return)}
                valueStyle={{ color: getReturnColor(summary?.excess_return) }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title={t('trading_center.performance.max_drawdown')}
                value={formatPercent(summary?.max_drawdown)}
                valueStyle={{ color: getReturnColor(summary?.max_drawdown) }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic title={t('trading_center.performance.position_count')} value={summary?.position_count ?? 0} />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic title={t('trading_center.performance.total_trades')} value={summary?.total_trades ?? 0} />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic title={t('trading_center.performance.snapshot_date')} value={summary?.snapshot_date ?? '-'} />
            </Card>
          </Col>
        </Row>

        <Card
          title={t('trading_center.performance.curve_title')}
          variant="borderless"
          extra={(
            <DatePicker.RangePicker
              size="small"
              value={curveRange}
              allowClear={false}
              format="YYYY-MM-DD"
              presets={rangePresets}
              disabledDate={(current) => current.isAfter(dayjs(), 'day')}
              onChange={(dates) => {
                if (!dates?.[0] || !dates[1]) {
                  return;
                }
                setCurveRange([dates[0], dates[1]]);
              }}
            />
          )}
        >
          <Spin spinning={curveLoading}>
            {items.length > 0 ? (
              <div ref={chartRef} style={{ height: 360, width: '100%' }} />
            ) : (
              <Empty description={t('trading_center.performance.empty')} />
            )}
          </Spin>
        </Card>

        <Card title={t('trading_center.performance.history_title')} variant="borderless" styles={{ body: { padding: 0 } }}>
          <Table
            columns={columns}
            dataSource={historyItems}
            rowKey="snapshot_date"
            loading={historyLoading}
            pagination={{
              current: historyPage,
              pageSize: historyPageSize,
              total: history?.total ?? 0,
              showSizeChanger: true,
            }}
            onChange={(pagination) => {
              const nextPage = pagination.current ?? 1;
              const nextPageSize = pagination.pageSize ?? 10;
              setHistoryPage(nextPage);
              setHistoryPageSize(nextPageSize);
              void loadHistory(nextPage, nextPageSize);
            }}
            scroll={{ x: 900 }}
          />
        </Card>
      </div>
    </Spin>
  );
};
