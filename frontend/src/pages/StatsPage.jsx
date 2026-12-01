
import { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  BarChart2,
  MapPin,
  Monitor,
  Smartphone,
  Globe,
  TrendingUp,
  TrendingDown,
  RefreshCw,
} from 'lucide-react';
import {
  formatDistanceToNow,
  format,
  subDays,
  startOfDay,
  endOfDay,
  eachDayOfInterval,
  isValid,
} from 'date-fns';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';

import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '../components/ui/tabs';
import { Separator } from '../components/ui/separator';
import { Skeleton } from '../components/ui/skeleton';
import { cn } from '../lib/cn';
import API_URL from '../config/api';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const COLORS = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#84cc16',
  '#f97316',
  '#6366f1',
];

// Chart configuration
function getChartOptions(title, isDoughnut = false) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: !isDoughnut,
        position: 'bottom',
        labels: {
          usePointStyle: true,
          padding: 20,
          font: {
            size: 12,
          },
        },
      },
      title: {
        display: !!title,
        text: title,
        font: {
          size: 16,
          weight: '600',
        },
        padding: {
          bottom: 20,
        },
      },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.9)',
        padding: 12,
        titleFont: {
          size: 13,
        },
        bodyFont: {
          size: 12,
        },
        cornerRadius: 8,
      },
    },
    scales: isDoughnut
      ? {}
      : {
          x: {
            grid: {
              display: false,
            },
            ticks: {
              font: {
                size: 11,
              },
            },
          },
          y: {
            beginAtZero: true,
            grid: {
              color: 'rgba(0, 0, 0, 0.05)',
            },
            ticks: {
              font: {
                size: 11,
              },
              stepSize: 1,
            },
          },
        },
  };
}

// Reusable statistic card
function StatCard({
  title,
  value,
  icon: Icon,
  trend,
  trendUp = true,
  className,
}) {
  return (
    <Card className={cn('relative overflow-hidden', className)}>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
              {title}
            </p>

            <p className="text-3xl font-bold text-gray-900 dark:text-white mt-1">
              {value}
            </p>

            {trend !== undefined && trend !== null && (
              <div className="flex items-center gap-1 mt-2">
                {trendUp ? (
                  <TrendingUp className="h-4 w-4 text-green-500" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-red-500" />
                )}

                <span
                  className={cn(
                    'text-sm font-medium',
                    trendUp ? 'text-green-500' : 'text-red-500'
                  )}
                >
                  {Math.abs(trend)}%
                </span>

                <span className="text-sm text-gray-500 dark:text-gray-400">
                  vs last period
                </span>
              </div>
            )}
          </div>

          <div className="p-3 bg-primary/10 rounded-xl text-primary">
            <Icon className="h-6 w-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Reusable chart card
function ChartCard({ title, children, className, scrollable = false }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>

      <CardContent className="pt-0">
        <div className={cn('h-64', scrollable && 'overflow-y-auto pr-1')}>{children}</div>
      </CardContent>
    </Card>
  );
}

// Loading skeletons
function SkeletonCard() {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="space-y-3">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </CardContent>
    </Card>
  );
}

function SkeletonChart() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-4 w-1/3" />
      </CardHeader>

      <CardContent className="pt-0">
        <Skeleton className="h-64 w-full" />
      </CardContent>
    </Card>
  );
}

// Safely format timestamps
function formatClickTime(timestamp) {
  const date = new Date(timestamp);

  if (!isValid(date)) {
    return 'Unknown';
  }

  return formatDistanceToNow(date, { addSuffix: true });
}

// Aggregate values into sorted chart data
function aggregateClicks(items, getLabel, key) {
  const counts = new Map();

  items.forEach((item) => {
    const label = getLabel(item) || 'Unknown';

    counts.set(label, (counts.get(label) || 0) + 1);
  });

  return Array.from(counts.entries())
    .map(([label, clicks], index) => ({
      [key]: label,
      clicks,
      color: COLORS[index % COLORS.length],
    }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 10);
}

const getDeviceLabel = (click) =>
  (typeof click.device === 'string' ? click.device : click.device?.type) || 'Unknown';

const getBrowserLabel = (click) =>
  (typeof click.browser === 'string' ? click.browser : click.browser?.name) || 'Unknown';

const getOsLabel = (click) =>
  (typeof click.os === 'string' ? click.os : click.os?.name) || 'Unknown';

// Main Stats Page
export function StatsPage() {
  const { code } = useParams();
  const navigate = useNavigate();

  const [timeRange, setTimeRange] = useState('30d');
  const [activeTab, setActiveTab] = useState('overview');

  // Fetch analytics data
  const {
    data,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['stats', code],

    queryFn: async () => {
      const response = await fetch(
        `${API_URL}/stats/${encodeURIComponent(code)}`
      );

      if (!response.ok) {
        let errorMessage = 'Failed to fetch stats';

        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } catch {
          // Keep the default error message if response is not JSON.
        }

        throw new Error(errorMessage);
      }

      return response.json();
    },

    enabled: !!code,
    retry: 1,
  });

  const urlData = data?.data;

  // Calculate analytics based on selected date range
  const stats = useMemo(() => {
    if (!urlData) {
      return {
        totalClicks: 0,
        uniqueCountries: 0,
        uniqueDevices: 0,
        uniqueReferrers: 0,
        clicksOverTime: [],
        clicksByCountry: [],
        clicksByDevice: [],
        clicksByBrowser: [],
        clicksByOS: [],
        clicksByReferrer: [],
        recentClicks: [],
      };
    }

    const clickDetails = Array.isArray(urlData.clickData)
      ? urlData.clickData
      : Array.isArray(urlData.analytics?.recentClicks)
        ? urlData.analytics.recentClicks
        : [];

    const now = new Date();

    let startDate;

    switch (timeRange) {
      case '7d':
        startDate = subDays(now, 7);
        break;

      case '30d':
        startDate = subDays(now, 30);
        break;

      case '90d':
        startDate = subDays(now, 90);
        break;

      default: {
        const createdAt = new Date(urlData.createdAt);

        startDate = isValid(createdAt)
          ? createdAt
          : clickDetails.reduce((earliest, click) => {
              const date = new Date(click.timestamp);

              return isValid(date) && date < earliest
                ? date
                : earliest;
            }, now);

        break;
      }
    }

    // Filter valid clicks within the selected date range.
    const filteredClicks = clickDetails.filter((click) => {
      const timestamp = new Date(click.timestamp);

      return (
        isValid(timestamp) &&
        timestamp >= startDate &&
        timestamp <= now
      );
    });

    // Group clicks by day in a single pass.
    const dailyCounts = new Map();

    filteredClicks.forEach((click) => {
      const date = new Date(click.timestamp);
      const dateKey = format(date, 'yyyy-MM-dd');

      dailyCounts.set(
        dateKey,
        (dailyCounts.get(dateKey) || 0) + 1
      );
    });

    // Build daily chart data.
    let clicksOverTime = [];

    if (startDate <= now) {
      const days = eachDayOfInterval({
        start: startOfDay(startDate),
        end: endOfDay(now),
      });

      clicksOverTime = days.map((day) => {
        const dateKey = format(day, 'yyyy-MM-dd');

        return {
          date: format(day, 'MMM d'),
          clicks: dailyCounts.get(dateKey) || 0,
        };
      });
    }

    // Aggregate analytics.
    const clicksByCountry = aggregateClicks(
      filteredClicks,
      (click) => click.country,
      'country'
    );

    const clicksByDevice = aggregateClicks(
      filteredClicks,
      getDeviceLabel,
      'device'
    );

    const clicksByBrowser = aggregateClicks(
      filteredClicks,
      getBrowserLabel,
      'browser'
    );

    const clicksByOS = aggregateClicks(
      filteredClicks,
      getOsLabel,
      'os'
    );

    const clicksByReferrer = aggregateClicks(
      filteredClicks,
      (click) => click.referrer || 'Direct',
      'referrer'
    );

    // Sort without mutating the original click data.
    const recentClicks = [...filteredClicks]
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() -
          new Date(a.timestamp).getTime()
      )
      .slice(0, 50);

    return {
      totalClicks: filteredClicks.length,

      uniqueCountries: new Set(
        filteredClicks
          .map((click) => click.country)
          .filter(Boolean)
      ).size,

      uniqueDevices: new Set(
        filteredClicks
          .map(getDeviceLabel)
          .filter(Boolean)
      ).size,

      uniqueReferrers: new Set(
        filteredClicks.map(
          (click) => click.referrer || 'Direct'
        )
      ).size,

      clicksOverTime,
      clicksByCountry,
      clicksByDevice,
      clicksByBrowser,
      clicksByOS,
      clicksByReferrer,
      recentClicks,
    };
  }, [urlData, timeRange]);

  // Line chart
  const lineChartData = {
    labels: stats.clicksOverTime.map((item) => item.date),

    datasets: [
      {
        label: 'Clicks',
        data: stats.clicksOverTime.map((item) => item.clicks),
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointHoverRadius: 6,
      },
    ],
  };

  // Country doughnut chart
  const countryChartData = {
    labels: stats.clicksByCountry.map((item) => item.country),

    datasets: [
      {
        data: stats.clicksByCountry.map((item) => item.clicks),
        backgroundColor: stats.clicksByCountry.map(
          (item) => item.color
        ),
        borderWidth: 0,
      },
    ],
  };

  // Device doughnut chart
  const deviceChartData = {
    labels: stats.clicksByDevice.map((item) => item.device),

    datasets: [
      {
        data: stats.clicksByDevice.map((item) => item.clicks),
        backgroundColor: stats.clicksByDevice.map(
          (item) => item.color
        ),
        borderWidth: 0,
      },
    ],
  };

  // Browser bar chart
  const browserChartData = {
    labels: stats.clicksByBrowser.map((item) => item.browser),

    datasets: [
      {
        label: 'Clicks',
        data: stats.clicksByBrowser.map((item) => item.clicks),
        backgroundColor: '#3b82f6',
        borderRadius: 6,
      },
    ],
  };

  // Operating system bar chart
  const osChartData = {
    labels: stats.clicksByOS.map((item) => item.os),

    datasets: [
      {
        label: 'Clicks',
        data: stats.clicksByOS.map((item) => item.clicks),
        backgroundColor: '#10b981',
        borderRadius: 6,
      },
    ],
  };

  // Referrer doughnut chart
  const referrerChartData = {
    labels: stats.clicksByReferrer.map(
      (item) => item.referrer
    ),

    datasets: [
      {
        data: stats.clicksByReferrer.map(
          (item) => item.clicks
        ),
        backgroundColor: stats.clicksByReferrer.map(
          (item) => item.color
        ),
        borderWidth: 0,
      },
    ],
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/dashboard')}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((item) => (
            <SkeletonCard key={item} />
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonChart />
          <SkeletonChart />
        </div>

        <SkeletonChart />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/dashboard')}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </div>

        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-red-500">
              Failed to load stats: {error.message}
            </p>

            <Button
              onClick={() => refetch()}
              className="mt-4"
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Empty state
  if (!urlData) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-500">
              No data available for this short link.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Main analytics dashboard
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/dashboard')}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>

          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
              Analytics for {urlData.shortCode}
            </h1>

            <p className="text-gray-500 dark:text-gray-400 text-sm">
              {urlData.title || urlData.originalUrl}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-500 dark:text-gray-400">
            Time Range:
          </label>

          <select
            value={timeRange}
            onChange={(event) => setTimeRange(event.target.value)}
            className="border rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-gray-800"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="all">All time</option>
          </select>

          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw
              className={cn(
                'h-4 w-4',
                isFetching && 'animate-spin'
              )}
            />
          </Button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Clicks"
          value={stats.totalClicks.toLocaleString()}
          icon={BarChart2}
        />

        <StatCard
          title="Countries"
          value={stats.uniqueCountries}
          icon={Globe}
        />

        <StatCard
          title="Device Types"
          value={stats.uniqueDevices}
          icon={Monitor}
        />

        <StatCard
          title="Referrers"
          value={stats.uniqueReferrers}
          icon={Smartphone}
        />
      </div>

      {/* Analytics Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="space-y-4"
      >
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">
            Overview
          </TabsTrigger>

          <TabsTrigger value="geography">
            Geography
          </TabsTrigger>

          <TabsTrigger value="technology">
            Technology
          </TabsTrigger>

          <TabsTrigger value="referrers">
            Referrers
          </TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartCard title="Clicks Over Time">
              <Line
                data={lineChartData}
                options={getChartOptions('Daily Clicks')}
              />
            </ChartCard>

            <ChartCard title="Top Countries">
              <Doughnut
                data={countryChartData}
                options={getChartOptions('Clicks by Country', true)}
              />
            </ChartCard>

            <ChartCard title="Device Types">
              <Doughnut
                data={deviceChartData}
                options={getChartOptions('Clicks by Device', true)}
              />
            </ChartCard>

            <ChartCard title="Top Referrers">
              <Doughnut
                data={referrerChartData}
                options={getChartOptions('Clicks by Referrer', true)}
              />
            </ChartCard>
          </div>
        </TabsContent>

        {/* Geography */}
        <TabsContent value="geography">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartCard title="Clicks by Country">
              <Bar
                data={{
                  labels: stats.clicksByCountry.map(
                    (item) => item.country
                  ),
                  datasets: [
                    {
                      label: 'Clicks',
                      data: stats.clicksByCountry.map(
                        (item) => item.clicks
                      ),
                      backgroundColor: stats.clicksByCountry.map(
                        (item) => item.color
                      ),
                      borderRadius: 6,
                    },
                  ],
                }}
                options={getChartOptions('Top Countries by Clicks')}
              />
            </ChartCard>

            <ChartCard title="Country Breakdown">
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {stats.clicksByCountry.length > 0 ? (
                  stats.clicksByCountry.map((item) => (
                    <div
                      key={item.country}
                      className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{
                            backgroundColor: item.color,
                          }}
                        />

                        <span className="font-medium text-gray-900 dark:text-white">
                          {item.country}
                        </span>
                      </div>

                      <div className="text-right">
                        <p className="font-semibold text-gray-900 dark:text-white">
                          {item.clicks}
                        </p>

                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {stats.totalClicks > 0
                            ? (
                                (item.clicks / stats.totalClicks) *
                                100
                              ).toFixed(1)
                            : 0}
                          %
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-center text-gray-500 py-8">
                    No country data available
                  </p>
                )}
              </div>
            </ChartCard>
          </div>
        </TabsContent>

        {/* Technology */}
        <TabsContent value="technology">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartCard title="Browsers">
              <Bar
                data={browserChartData}
                options={getChartOptions('Clicks by Browser')}
              />
            </ChartCard>

            <ChartCard title="Operating Systems">
              <Bar
                data={osChartData}
                options={getChartOptions('Clicks by OS')}
              />
            </ChartCard>

            <ChartCard title="Device Types">
              <Bar
                data={deviceChartData}
                options={getChartOptions('Clicks by Device Type')}
              />
            </ChartCard>

            <ChartCard title="Technology Breakdown" scrollable>
              <div className="space-y-3">
                {/* Browser Breakdown */}
                <div>
                  <h4 className="font-medium text-gray-900 dark:text-white mb-3">
                    Browsers
                  </h4>

                  <div className="space-y-2">
                    {stats.clicksByBrowser.map((item) => (
                      <div
                        key={item.browser}
                        className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded"
                      >
                        <div className="flex items-center gap-2">
                          <div
                            className="w-3 h-3 rounded"
                            style={{
                              backgroundColor: item.color,
                            }}
                          />

                          <span className="text-sm text-gray-700 dark:text-gray-300">
                            {item.browser}
                          </span>
                        </div>

                        <span className="font-medium text-gray-900 dark:text-white">
                          {item.clicks}
                        </span>
                      </div>
                    ))}

                    {stats.clicksByBrowser.length === 0 && (
                      <p className="text-sm text-gray-500">
                        No browser data available
                      </p>
                    )}
                  </div>
                </div>

                <Separator />

                {/* Operating System Breakdown */}
                <div>
                  <h4 className="font-medium text-gray-900 dark:text-white mb-3">
                    Operating Systems
                  </h4>

                  <div className="space-y-2">
                    {stats.clicksByOS.map((item) => (
                      <div
                        key={item.os}
                        className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded"
                      >
                        <div className="flex items-center gap-2">
                          <div
                            className="w-3 h-3 rounded"
                            style={{
                              backgroundColor: item.color,
                            }}
                          />

                          <span className="text-sm text-gray-700 dark:text-gray-300">
                            {item.os}
                          </span>
                        </div>

                        <span className="font-medium text-gray-900 dark:text-white">
                          {item.clicks}
                        </span>
                      </div>
                    ))}

                    {stats.clicksByOS.length === 0 && (
                      <p className="text-sm text-gray-500">
                        No operating system data available
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </ChartCard>
          </div>
        </TabsContent>

        {/* Referrers */}
        <TabsContent value="referrers">
          <ChartCard title="Referrers" className="lg:col-span-2">
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {stats.clicksByReferrer.length > 0 ? (
                stats.clicksByReferrer.map((item) => (
                  <div
                    key={item.referrer}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{
                          backgroundColor: item.color,
                        }}
                      />

                      <span className="font-medium text-gray-900 dark:text-white truncate">
                        {item.referrer === 'Direct'
                          ? 'Direct (Typed/Bookmark)'
                          : item.referrer}
                      </span>
                    </div>

                    <div className="text-right ml-4">
                      <p className="font-semibold text-gray-900 dark:text-white">
                        {item.clicks}
                      </p>

                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {stats.totalClicks > 0
                          ? (
                              (item.clicks / stats.totalClicks) *
                              100
                            ).toFixed(1)
                          : 0}
                        %
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-gray-500 dark:text-gray-400 py-8">
                  No referrer data available
                </p>
              )}
            </div>
          </ChartCard>
        </TabsContent>
      </Tabs>

      {/* Recent Clicks */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Clicks</CardTitle>

          <Badge variant="outline">
            {stats.recentClicks.length} clicks
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          {stats.recentClicks.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-gray-50 dark:bg-gray-800">
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Time
                    </th>

                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Location
                    </th>

                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Device
                    </th>

                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Browser
                    </th>

                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      OS
                    </th>

                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Referrer
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {stats.recentClicks.map((click, index) => (
                    <tr
                      key={click._id || `${click.timestamp}-${index}`}
                      className="hover:bg-gray-50 dark:hover:bg-gray-800"
                    >
                      {/* Time */}
                      <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
                        {formatClickTime(click.timestamp)}
                      </td>

                      {/* Location */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-gray-400" />

                          <span className="text-sm text-gray-900 dark:text-white">
                            {click.city
                              ? `${click.city}, ${click.country || 'Unknown'}`
                              : click.country || 'Unknown'}
                          </span>
                        </div>
                      </td>

                      {/* Device */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {getDeviceLabel(click).toLowerCase() === 'mobile' ? (
                            <Smartphone className="h-4 w-4 text-gray-400" />
                          ) : (
                            <Monitor className="h-4 w-4 text-gray-400" />
                          )}

                          <span className="text-sm text-gray-900 dark:text-white capitalize">
                            {getDeviceLabel(click)}
                          </span>
                        </div>
                      </td>

                      {/* Browser */}
                      <td className="px-6 py-4 text-sm text-gray-900 dark:text-white">
                        {getBrowserLabel(click)}
                        {click.browser?.version
                          ? ` ${click.browser.version}`
                          : ''}
                      </td>

                      {/* Operating System */}
                      <td className="px-6 py-4 text-sm text-gray-900 dark:text-white">
                        {getOsLabel(click)}
                        {click.os?.version
                          ? ` ${click.os.version}`
                          : ''}
                      </td>

                      {/* Referrer */}
                      <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 truncate max-w-xs">
                        {click.referrer || 'Direct'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 text-center">
              <p className="text-gray-500 dark:text-gray-400">
                No clicks recorded yet
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default StatsPage;
