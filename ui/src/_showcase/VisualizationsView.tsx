/**
 * VisualizationsView - Data visualizations with Vega-Lite
 *
 * @showcase This component is in _showcase/ for reference.
 * @requires npm install vega vega-lite react-vega vega-embed --legacy-peer-deps
 * @usage Copy to components/, install deps, import in App.tsx
 *
 * Features:
 * - Bar, line, pie, scatter, area, and heatmap charts
 * - Tabbed views (Overview/Sales/Analytics)
 * - Time range selector
 * - Export and refresh actions
 */
import React, { useState } from 'react';
import { Card, CardBody, Button, Chip, Tooltip, Select, SelectItem, Tabs, Tab } from '@heroui/react';
import { VegaEmbed } from 'react-vega';
import type { VisualizationSpec } from 'vega-embed';
import {
  BarChart3,
  LineChart,
  PieChart,
  ScatterChart,
  TrendingUp,
  Download,
  RefreshCw,
  Maximize2,
  Filter,
  Calendar,
  Layers
} from 'lucide-react';

const salesData = [
  { month: 'Jan', sales: 4200, profit: 1200, region: 'North' },
  { month: 'Feb', sales: 5100, profit: 1800, region: 'North' },
  { month: 'Mar', sales: 6300, profit: 2400, region: 'North' },
  { month: 'Apr', sales: 5800, profit: 2100, region: 'North' },
  { month: 'May', sales: 7200, profit: 3200, region: 'North' },
  { month: 'Jun', sales: 8100, profit: 3800, region: 'North' },
  { month: 'Jan', sales: 3800, profit: 1000, region: 'South' },
  { month: 'Feb', sales: 4200, profit: 1400, region: 'South' },
  { month: 'Mar', sales: 5100, profit: 1900, region: 'South' },
  { month: 'Apr', sales: 4900, profit: 1700, region: 'South' },
  { month: 'May', sales: 6100, profit: 2600, region: 'South' },
  { month: 'Jun', sales: 6800, profit: 3100, region: 'South' }
];

const categoryData = [
  { category: 'Electronics', value: 42000, growth: 15 },
  { category: 'Clothing', value: 28000, growth: 8 },
  { category: 'Food', value: 35000, growth: 12 },
  { category: 'Home', value: 19000, growth: 5 },
  { category: 'Sports', value: 15000, growth: 22 },
  { category: 'Books', value: 8000, growth: -3 }
];

const scatterData = Array.from({ length: 50 }, (_, i) => ({
  x: Math.random() * 100,
  y: Math.random() * 100 + Math.random() * 30,
  size: Math.random() * 500 + 100,
  category: ['A', 'B', 'C'][Math.floor(Math.random() * 3)]
}));

const timeSeriesData = Array.from({ length: 30 }, (_, i) => {
  const date = new Date();
  date.setDate(date.getDate() - 30 + i);
  return {
    date: date.toISOString().split('T')[0],
    value: Math.sin(i / 5) * 20 + 50 + Math.random() * 10,
    forecast: i > 20 ? Math.sin(i / 5) * 20 + 50 + Math.random() * 5 : null
  };
});

const heatmapData: { day: string; hour: number; value: number }[] = [];
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
days.forEach(day => {
  for (let hour = 0; hour < 24; hour++) {
    heatmapData.push({
      day,
      hour,
      value: Math.random() * 100
    });
  }
});

const barChartSpec: VisualizationSpec = {
  $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
  width: 'container',
  height: 250,
  data: { values: salesData },
  mark: { type: 'bar', cornerRadiusTopLeft: 4, cornerRadiusTopRight: 4 },
  encoding: {
    x: { field: 'month', type: 'ordinal', title: 'Month', axis: { labelAngle: 0 } },
    y: { field: 'sales', type: 'quantitative', title: 'Sales ($)' },
    color: {
      field: 'region',
      type: 'nominal',
      scale: { range: ['#0070f3', '#7928ca'] },
      title: 'Region'
    },
    xOffset: { field: 'region' }
  },
  config: {
    view: { stroke: null },
    axis: { domainColor: '#e5e7eb', tickColor: '#e5e7eb', gridColor: '#f3f4f6' }
  }
};

const lineChartSpec: VisualizationSpec = {
  $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
  width: 'container',
  height: 250,
  data: { values: timeSeriesData },
  layer: [
    {
      mark: { type: 'line', strokeWidth: 2, color: '#0070f3' },
      encoding: {
        x: { field: 'date', type: 'temporal', title: 'Date' },
        y: { field: 'value', type: 'quantitative', title: 'Value' }
      }
    },
    {
      mark: { type: 'line', strokeWidth: 2, strokeDash: [5, 5], color: '#f5a524' },
      encoding: {
        x: { field: 'date', type: 'temporal' },
        y: { field: 'forecast', type: 'quantitative' }
      }
    },
    {
      mark: { type: 'point', filled: true, size: 60, color: '#0070f3' },
      encoding: {
        x: { field: 'date', type: 'temporal' },
        y: { field: 'value', type: 'quantitative' },
        tooltip: [
          { field: 'date', type: 'temporal', title: 'Date' },
          { field: 'value', type: 'quantitative', title: 'Value', format: '.1f' }
        ]
      }
    }
  ],
  config: {
    view: { stroke: null },
    axis: { domainColor: '#e5e7eb', tickColor: '#e5e7eb', gridColor: '#f3f4f6' }
  }
};

const pieChartSpec: VisualizationSpec = {
  $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
  width: 250,
  height: 250,
  data: { values: categoryData },
  mark: { type: 'arc', innerRadius: 60 },
  encoding: {
    theta: { field: 'value', type: 'quantitative' },
    color: {
      field: 'category',
      type: 'nominal',
      scale: { range: ['#0070f3', '#7928ca', '#17c964', '#f5a524', '#f31260', '#889096'] },
      title: 'Category'
    },
    tooltip: [
      { field: 'category', type: 'nominal', title: 'Category' },
      { field: 'value', type: 'quantitative', title: 'Value', format: ',.0f' }
    ]
  },
  config: { view: { stroke: null } }
};

const scatterPlotSpec: VisualizationSpec = {
  $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
  width: 'container',
  height: 250,
  data: { values: scatterData },
  mark: { type: 'circle', opacity: 0.7 },
  encoding: {
    x: { field: 'x', type: 'quantitative', title: 'X Axis' },
    y: { field: 'y', type: 'quantitative', title: 'Y Axis' },
    size: { field: 'size', type: 'quantitative', title: 'Size', legend: null },
    color: {
      field: 'category',
      type: 'nominal',
      scale: { range: ['#0070f3', '#17c964', '#f5a524'] },
      title: 'Category'
    },
    tooltip: [
      { field: 'x', type: 'quantitative', format: '.1f' },
      { field: 'y', type: 'quantitative', format: '.1f' },
      { field: 'category', type: 'nominal' }
    ]
  },
  config: {
    view: { stroke: null },
    axis: { domainColor: '#e5e7eb', tickColor: '#e5e7eb', gridColor: '#f3f4f6' }
  }
};

const areaChartSpec: VisualizationSpec = {
  $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
  width: 'container',
  height: 250,
  data: { values: salesData },
  mark: { type: 'area', opacity: 0.7, line: true },
  encoding: {
    x: { field: 'month', type: 'ordinal', title: 'Month', axis: { labelAngle: 0 } },
    y: { field: 'profit', type: 'quantitative', title: 'Profit ($)', stack: 'zero' },
    color: {
      field: 'region',
      type: 'nominal',
      scale: { range: ['#0070f3', '#7928ca'] },
      title: 'Region'
    },
    tooltip: [
      { field: 'month', type: 'ordinal', title: 'Month' },
      { field: 'profit', type: 'quantitative', title: 'Profit', format: ',.0f' },
      { field: 'region', type: 'nominal', title: 'Region' }
    ]
  },
  config: {
    view: { stroke: null },
    axis: { domainColor: '#e5e7eb', tickColor: '#e5e7eb', gridColor: '#f3f4f6' }
  }
};

const heatmapSpec: VisualizationSpec = {
  $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
  width: 'container',
  height: 200,
  data: { values: heatmapData },
  mark: 'rect',
  encoding: {
    x: { field: 'hour', type: 'ordinal', title: 'Hour' },
    y: { field: 'day', type: 'ordinal', title: 'Day' },
    color: {
      field: 'value',
      type: 'quantitative',
      scale: { scheme: 'blues' },
      title: 'Activity'
    },
    tooltip: [
      { field: 'day', type: 'ordinal' },
      { field: 'hour', type: 'ordinal' },
      { field: 'value', type: 'quantitative', format: '.0f' }
    ]
  },
  config: { view: { stroke: null }, axis: { domain: false, ticks: false } }
};

interface VisualizationsViewProps {
  onChartSelect?: (chartType: string) => void;
}

export const VisualizationsView: React.FC<VisualizationsViewProps> = ({ onChartSelect }) => {
  const [timeRange, setTimeRange] = useState('6m');
  const [selectedTab, setSelectedTab] = useState('overview');

  return (
    <>
      <Card className="shadow-md border border-default-200">
        <CardBody className="p-0">
          <div className="px-4 py-3 border-b border-default-200 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <BarChart3 className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-default-900">Data Visualizations</h3>
                <p className="text-xs text-default-500">
                  Interactive charts powered by Vega-Lite
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Select
                size="sm"
                selectedKeys={[timeRange]}
                onSelectionChange={(keys) => setTimeRange(Array.from(keys)[0] as string)}
                className="w-32"
                aria-label="Time range"
              >
                <SelectItem key="1m">Last Month</SelectItem>
                <SelectItem key="3m">Last 3 Months</SelectItem>
                <SelectItem key="6m">Last 6 Months</SelectItem>
                <SelectItem key="1y">Last Year</SelectItem>
              </Select>
              <Tooltip content="Refresh data">
                <Button isIconOnly size="sm" variant="light">
                  <RefreshCw className="w-4 h-4" />
                </Button>
              </Tooltip>
              <Tooltip content="Export">
                <Button isIconOnly size="sm" variant="light">
                  <Download className="w-4 h-4" />
                </Button>
              </Tooltip>
            </div>
          </div>

          <div className="px-4 py-2 border-b border-default-200">
            <Tabs
              selectedKey={selectedTab}
              onSelectionChange={(key) => setSelectedTab(key as string)}
              variant="underlined"
              classNames={{
                tabList: 'gap-4',
                cursor: 'bg-primary',
                tab: 'px-0 h-10',
                tabContent: 'group-data-[selected=true]:text-primary font-medium'
              }}
            >
              <Tab
                key="overview"
                title={
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4" />
                    Overview
                  </div>
                }
              />
              <Tab
                key="sales"
                title={
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" />
                    Sales
                  </div>
                }
              />
              <Tab
                key="analytics"
                title={
                  <div className="flex items-center gap-2">
                    <ScatterChart className="w-4 h-4" />
                    Analytics
                  </div>
                }
              />
            </Tabs>
          </div>

          <div className="p-4">
            {selectedTab === 'overview' && (
              <div className="grid grid-cols-2 gap-4">
                <Card className="shadow-sm border border-default-200">
                  <CardBody className="p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-primary" />
                        <span className="font-medium text-sm">Sales by Region</span>
                      </div>
                      <Tooltip content="Expand">
                        <Button isIconOnly size="sm" variant="light">
                          <Maximize2 className="w-4 h-4" />
                        </Button>
                      </Tooltip>
                    </div>
                    <VegaEmbed spec={barChartSpec} actions={false} />
                  </CardBody>
                </Card>

                <Card className="shadow-sm border border-default-200">
                  <CardBody className="p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <PieChart className="w-4 h-4 text-secondary" />
                        <span className="font-medium text-sm">Category Distribution</span>
                      </div>
                      <Tooltip content="Expand">
                        <Button isIconOnly size="sm" variant="light">
                          <Maximize2 className="w-4 h-4" />
                        </Button>
                      </Tooltip>
                    </div>
                    <div className="flex justify-center">
                      <VegaEmbed spec={pieChartSpec} actions={false} />
                    </div>
                  </CardBody>
                </Card>

                <Card className="shadow-sm border border-default-200">
                  <CardBody className="p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <LineChart className="w-4 h-4 text-success" />
                        <span className="font-medium text-sm">Trend Analysis</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Chip size="sm" color="primary" variant="flat">Actual</Chip>
                        <Chip size="sm" color="warning" variant="flat">Forecast</Chip>
                      </div>
                    </div>
                    <VegaEmbed spec={lineChartSpec} actions={false} />
                  </CardBody>
                </Card>

                <Card className="shadow-sm border border-default-200">
                  <CardBody className="p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <ScatterChart className="w-4 h-4 text-warning" />
                        <span className="font-medium text-sm">Correlation Analysis</span>
                      </div>
                      <Tooltip content="Expand">
                        <Button isIconOnly size="sm" variant="light">
                          <Maximize2 className="w-4 h-4" />
                        </Button>
                      </Tooltip>
                    </div>
                    <VegaEmbed spec={scatterPlotSpec} actions={false} />
                  </CardBody>
                </Card>
              </div>
            )}

            {selectedTab === 'sales' && (
              <div className="space-y-4">
                <Card className="shadow-sm border border-default-200">
                  <CardBody className="p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-primary" />
                        <span className="font-medium text-sm">Profit by Region (Stacked Area)</span>
                      </div>
                    </div>
                    <VegaEmbed spec={areaChartSpec} actions={false} />
                  </CardBody>
                </Card>

                <div className="grid grid-cols-2 gap-4">
                  <Card className="shadow-sm border border-default-200">
                    <CardBody className="p-4">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <BarChart3 className="w-4 h-4 text-primary" />
                          <span className="font-medium text-sm">Monthly Sales Comparison</span>
                        </div>
                      </div>
                      <VegaEmbed spec={barChartSpec} actions={false} />
                    </CardBody>
                  </Card>

                  <Card className="shadow-sm border border-default-200">
                    <CardBody className="p-4">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <PieChart className="w-4 h-4 text-secondary" />
                          <span className="font-medium text-sm">Revenue by Category</span>
                        </div>
                      </div>
                      <div className="flex justify-center">
                        <VegaEmbed spec={pieChartSpec} actions={false} />
                      </div>
                    </CardBody>
                  </Card>
                </div>
              </div>
            )}

            {selectedTab === 'analytics' && (
              <div className="space-y-4">
                <Card className="shadow-sm border border-default-200">
                  <CardBody className="p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-primary" />
                        <span className="font-medium text-sm">Activity Heatmap</span>
                      </div>
                      <span className="text-xs text-default-500">Hourly activity by day of week</span>
                    </div>
                    <VegaEmbed spec={heatmapSpec} actions={false} />
                  </CardBody>
                </Card>

                <div className="grid grid-cols-2 gap-4">
                  <Card className="shadow-sm border border-default-200">
                    <CardBody className="p-4">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <ScatterChart className="w-4 h-4 text-warning" />
                          <span className="font-medium text-sm">Multi-dimensional Analysis</span>
                        </div>
                      </div>
                      <VegaEmbed spec={scatterPlotSpec} actions={false} />
                    </CardBody>
                  </Card>

                  <Card className="shadow-sm border border-default-200">
                    <CardBody className="p-4">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <LineChart className="w-4 h-4 text-success" />
                          <span className="font-medium text-sm">Predictive Trend</span>
                        </div>
                      </div>
                      <VegaEmbed spec={lineChartSpec} actions={false} />
                    </CardBody>
                  </Card>
                </div>
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total Revenue', value: '$147,000', change: '+12.5%', positive: true },
          { label: 'Avg Order Value', value: '$284', change: '+8.2%', positive: true },
          { label: 'Conversion Rate', value: '3.2%', change: '-0.4%', positive: false },
          { label: 'Active Users', value: '12,847', change: '+15.3%', positive: true }
        ].map((stat, idx) => (
          <Card key={idx} className="shadow-sm border border-default-200">
            <CardBody className="p-4">
              <div className="text-xs text-default-500 font-medium">{stat.label}</div>
              <div className="text-2xl font-bold text-default-900 mt-1">{stat.value}</div>
              <Chip
                size="sm"
                color={stat.positive ? 'success' : 'danger'}
                variant="flat"
                className="mt-2"
              >
                {stat.change}
              </Chip>
            </CardBody>
          </Card>
        ))}
      </div>
    </>
  );
};

export default VisualizationsView;
