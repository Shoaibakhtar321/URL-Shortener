// ========================================
// URL Shortener - Frontend JavaScript
// ========================================

(function() {
  'use strict';

  // ========================================
  // Utility Functions
  // ========================================
  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => [...context.querySelectorAll(selector)];

  const show = (el) => el.classList.remove('hidden');
  const hide = (el) => el.classList.add('hidden');
  const toggle = (el, force) => el.classList.toggle('hidden', force);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatRelativeTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;

    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
  };

  const truncate = (str, length = 50) => {
    if (str.length <= length) return str;
    return str.slice(0, length) + '...';
  };

  // Toast notifications
  function showToast(message, type = 'info') {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const icons = {
      success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>',
      error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>',
      info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>',
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <div class="toast-icon">${icons[type]}</div>
      <span class="toast-message">${message}</span>
      <button class="toast-close" aria-label="Dismiss">&times;</button>
    `;

    container.appendChild(toast);

    toast.querySelector('.toast-close').addEventListener('click', () => {
      toast.style.animation = 'slideInRight 0.3s ease reverse';
      setTimeout(() => toast.remove(), 300);
    });

    setTimeout(() => {
      if (toast.parentNode) {
        toast.style.animation = 'slideInRight 0.3s ease reverse';
        setTimeout(() => toast.remove(), 300);
      }
    }, 5000);
  }

  // Copy to clipboard
  async function copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied to clipboard!', 'success');
      return true;
    } catch (err) {
      // Fallback for older browsers
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        showToast('Copied to clipboard!', 'success');
        return true;
      } catch (e) {
        showToast('Failed to copy', 'error');
        return false;
      } finally {
        document.body.removeChild(textarea);
      }
    }
  }

  // ========================================
  // Index Page - URL Shortening Form
  // ========================================
  function initIndexPage() {
    const form = $('#shorten-form');
    const resultSection = $('#result-section');
    const submitBtn = $('#submit-btn');
    const urlInput = $('#originalUrl');
    const customSlugInput = $('#customSlug');
    const titleInput = $('#title');
    const urlError = $('#url-error');
    const createAnotherBtn = $('#create-another');
    const copyBtn = $('#copy-btn');
    const qrDownload = $('#qr-download');
    const viewStatsBtn = $('#view-stats');
    const shortCodeEl = $('#short-code');
    const originalUrlDisplay = $('#original-url-display');
    const createdDateEl = $('#created-date');
    const qrContainer = $('#qr-container');
    const qrImage = $('#qr-image');

    if (!form) return;

    let currentShortUrl = '';

    // Form validation
    function validateUrl(url) {
      try {
        new URL(url);
        return url.startsWith('http://') || url.startsWith('https://');
      } catch {
        return false;
      }
    }

    function showError(message) {
      urlError.textContent = message;
      urlInput.setAttribute('aria-invalid', 'true');
    }

    function clearError() {
      urlError.textContent = '';
      urlInput.removeAttribute('aria-invalid');
    }

    // Real-time validation
    urlInput.addEventListener('input', () => {
      if (urlInput.value && !validateUrl(urlInput.value)) {
        showError('Please enter a valid URL (including http:// or https://)');
      } else {
        clearError();
      }
    });

    // Custom slug validation
    customSlugInput.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/[^a-zA-Z0-9_-]/g, '');
    });

    // Form submission
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearError();

      const originalUrl = urlInput.value.trim();
      const customSlug = customSlugInput.value.trim() || undefined;
      const title = titleInput.value.trim() || undefined;

      if (!originalUrl) {
        showError('Please enter a URL to shorten');
        urlInput.focus();
        return;
      }

      if (!validateUrl(originalUrl)) {
        showError('Please enter a valid URL (including http:// or https://)');
        urlInput.focus();
        return;
      }

      // Show loading state
      submitBtn.classList.add('loading');
      submitBtn.disabled = true;

      try {
        const response = await fetch('/api/shorten', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ originalUrl, customSlug, title }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to create short URL');
        }

        // Display result
        currentShortUrl = data.data.shortUrl;
        shortCodeEl.textContent = data.data.shortCode;
        originalUrlDisplay.textContent = data.data.originalUrl;
        createdDateEl.textContent = formatDate(data.data.createdAt);
        viewStatsBtn.href = `/stats/${data.data.shortCode}`;

        if (data.data.qrCode) {
          qrImage.src = data.data.qrCode;
          qrDownload.href = data.data.qrCode;
          show(qrContainer);
        } else {
          hide(qrContainer);
        }

        hide(form);
        show(resultSection);
        resultSection.scrollIntoView({ behavior: 'smooth', block: 'center' });

        showToast('Short URL created successfully!', 'success');
      } catch (error) {
        showError(error.message);
        showToast(error.message, 'error');
      } finally {
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
      }
    });

    // Create another link
    createAnotherBtn.addEventListener('click', () => {
      form.reset();
      hide(resultSection);
      show(form);
      urlInput.focus();
    });

    // Copy button
    copyBtn.addEventListener('click', () => {
      copyToClipboard(currentShortUrl);
    });

    // View stats link
    viewStatsBtn.addEventListener('click', (e) => {
      // Let the link work normally
    });
  }

  // ========================================
  // Dashboard Page
  // ========================================
  function initDashboardPage() {
    const tableBody = $('#links-table-body');
    const tableContainer = $('#links-table-container');
    const emptyState = $('#empty-state');
    const loading = $('#loading');
    const pagination = $('#pagination');
    const deleteModal = $('#delete-modal');
    const cancelDelete = $('#cancel-delete');
    const confirmDelete = $('#confirm-delete');

    if (!tableBody) return;

    let currentPage = 1;
    let deleteTargetCode = null;

    // Load links
    async function loadLinks(page = 1) {
      show(loading);
      hide(tableContainer);
      hide(emptyState);

      try {
        const response = await fetch(`/api/urls?page=${page}&limit=20`);
        const data = await response.json();

        if (!response.ok) throw new Error(data.error || 'Failed to load links');

        if (data.data.length === 0) {
          hide(loading);
          show(emptyState);
          hide(pagination);
          return;
        }

        renderLinks(data.data);
        renderPagination(data.pagination);
        hide(loading);
        show(tableContainer);
        hide(emptyState);
      } catch (error) {
        hide(loading);
        showToast(error.message, 'error');
        show(emptyState);
      }
    }

    function renderLinks(links) {
      tableBody.innerHTML = links.map(link => `
        <tr data-code="${link.shortCode}">
          <td>
            <a href="${link.shortUrl}" target="_blank" rel="noopener noreferrer" class="short-link">
              <code>${link.shortCode}</code>
            </a>
          </td>
          <td>
            <a href="${link.originalUrl}" target="_blank" rel="noopener noreferrer" class="original-link" title="${link.originalUrl}">
              ${truncate(link.originalUrl, 60)}
            </a>
          </td>
          <td>
            <span class="click-count">${link.clicks.toLocaleString()}</span>
          </td>
          <td>${formatRelativeTime(link.createdAt)}</td>
          <td>
            ${link.expiresAt ? formatDate(link.expiresAt) : '<span class="text-muted">Never</span>'}
          </td>
          <td>
            <span class="tag ${link.isActive ? 'tag-active' : 'tag-inactive'}">
              ${link.isActive ? 'Active' : 'Inactive'}
            </span>
          </td>
          <td>
            <div class="table-actions">
              <a href="/stats/${link.shortCode}" class="btn btn-secondary btn-sm" title="View analytics">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="18" y1="20" x2="18" y2="10"></line>
                  <line x1="12" y1="20" x2="12" y2="4"></line>
                  <line x1="6" y1="20" x2="6" y2="14"></line>
                </svg>
              </a>
              <button class="btn btn-ghost btn-sm delete-btn" data-code="${link.shortCode}" title="Delete">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"></path>
                </svg>
              </button>
            </div>
          </td>
        </tr>
      `).join('');

      // Add delete button listeners
      $$('.delete-btn', tableBody).forEach(btn => {
        btn.addEventListener('click', () => openDeleteModal(btn.dataset.code));
      });
    }

    function renderPagination(paginationData) {
      if (paginationData.pages <= 1) {
        hide(pagination);
        return;
      }

      show(pagination);
      let html = '';

      // Previous button
      html += `
        <button class="btn btn-secondary btn-sm" ${paginationData.page === 1 ? 'disabled' : ''} data-page="${paginationData.page - 1}">
          Previous
        </button>
      `;

      // Page numbers
      const start = Math.max(1, paginationData.page - 2);
      const end = Math.min(paginationData.pages, start + 4);

      for (let i = start; i <= end; i++) {
        html += `
          <button class="btn ${i === paginationData.page ? 'btn-primary' : 'btn-secondary'} btn-sm" data-page="${i}">
            ${i}
          </button>
        `;
      }

      // Next button
      html += `
        <button class="btn btn-secondary btn-sm" ${paginationData.page === paginationData.pages ? 'disabled' : ''} data-page="${paginationData.page + 1}">
          Next
        </button>
      `;

      pagination.innerHTML = html;

      // Add click listeners
      $$('button[data-page]', pagination).forEach(btn => {
        btn.addEventListener('click', () => {
          const page = parseInt(btn.dataset.page);
          if (page !== currentPage && page >= 1 && page <= paginationData.pages) {
            currentPage = page;
            loadLinks(page);
          }
        });
      });
    }

    // Delete modal
    function openDeleteModal(code) {
      deleteTargetCode = code;
      show(deleteModal);
    }

    function closeDeleteModal() {
      hide(deleteModal);
      deleteTargetCode = null;
    }

    cancelDelete.addEventListener('click', closeDeleteModal);

    deleteModal.addEventListener('click', (e) => {
      if (e.target === deleteModal) closeDeleteModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !deleteModal.classList.contains('hidden')) {
        closeDeleteModal();
      }
    });

    confirmDelete.addEventListener('click', async () => {
      if (!deleteTargetCode) return;

      confirmDelete.disabled = true;
      confirmDelete.textContent = 'Deleting...';

      try {
        const response = await fetch(`/api/urls/${deleteTargetCode}`, {
          method: 'DELETE',
        });

        const data = await response.json();

        if (!response.ok) throw new Error(data.error || 'Failed to delete');

        showToast('Link deleted successfully', 'success');
        closeDeleteModal();
        loadLinks(currentPage);
      } catch (error) {
        showToast(error.message, 'error');
      } finally {
        confirmDelete.disabled = false;
        confirmDelete.textContent = 'Delete';
      }
    });

    // Initial load
    loadLinks(1);
  }

  // ========================================
  // Stats Page
  // ========================================
  function initStatsPage() {
    const code = new URLSearchParams(window.location.search).get('code') ||
                 window.location.pathname.split('/stats/')[1];

    if (!code) return;

    const loading = $('#loading');
    const errorState = $('#error-state');
    const statsContent = $('#stats-content');
    const statsShortCode = $('#stats-short-code');
    const statsOriginalUrl = $('#stats-original-url');
    const statsCreated = $('#stats-created');
    const statsStatus = $('#stats-status');
    const copyStatsUrl = $('#copy-stats-url');
    const recentClicksBody = $('#recent-clicks-body');

    // Metric elements
    const metricTotalClicks = $('#metric-total-clicks');
    const metricCountries = $('#metric-countries');
    const metricDevices = $('#metric-devices');
    const metricFirstClick = $('#metric-first-click');

    // Charts
    let clicksChart, countriesChart, devicesChart, browsersChart, referrersChart, osChart;

    // Load stats
    async function loadStats() {
      show(loading);
      hide(errorState);
      hide(statsContent);

      try {
        const response = await fetch(`/api/stats/${code}`);
        const data = await response.json();

        if (!response.ok) throw new Error(data.error || 'Failed to load stats');

        renderStats(data.data);
        hide(loading);
        show(statsContent);
      } catch (error) {
        hide(loading);
        show(errorState);
      }
    }

    function renderStats(data) {
      // Header info
      statsShortCode.textContent = data.shortCode;
      statsOriginalUrl.textContent = data.originalUrl;
      statsCreated.textContent = `Created ${formatRelativeTime(data.createdAt)}`;
      statsStatus.textContent = data.isActive ? 'Active' : 'Inactive';
      statsStatus.className = `tag ${data.isActive ? 'tag-active' : 'tag-inactive'}`;
      copyStatsUrl.onclick = () => copyToClipboard(data.shortUrl);

      // Metrics
      metricTotalClicks.textContent = data.totalClicks.toLocaleString();

      const countriesCount = Object.keys(data.analytics.clicksByCountry).length;
      metricCountries.textContent = countriesCount;

      const devicesCount = Object.keys(data.analytics.clicksByDevice).length;
      metricDevices.textContent = devicesCount;

      const firstClick = data.analytics.recentClicks[data.analytics.recentClicks.length - 1];
      metricFirstClick.textContent = firstClick ? formatRelativeTime(firstClick.timestamp) : '-';

      // Render charts
      renderCharts(data.analytics);

      // Render recent clicks table
      renderRecentClicks(data.analytics.recentClicks);
    }

    function renderCharts(analytics) {
      // Destroy existing charts
      [clicksChart, countriesChart, devicesChart, browsersChart, referrersChart, osChart].forEach(chart => {
        if (chart) chart.destroy();
      });

      // Clicks over time chart
      const clicksCtx = $('#clicks-chart');
      if (clicksCtx && Object.keys(analytics.clicksByDate).length > 0) {
        hide($('#no-clicks-data'));
        const sortedDates = Object.entries(analytics.clicksByDate).sort(([a], [b]) => a.localeCompare(b));
        clicksChart = new Chart(clicksCtx, {
          type: 'line',
          data: {
            labels: sortedDates.map(([date]) => formatDate(date + 'T00:00:00')),
            datasets: [{
              label: 'Clicks',
              data: sortedDates.map(([, count]) => count),
              borderColor: getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim(),
              backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--color-primary-light').trim(),
              fill: true,
              tension: 0.3,
              pointRadius: 4,
              pointHoverRadius: 6,
            }],
          },
          options: getChartOptions('Clicks per Day'),
        });
      } else {
        show($('#no-clicks-data'));
      }

      // Countries chart
      const countriesCtx = $('#countries-chart');
      if (countriesCtx && Object.keys(analytics.clicksByCountry).length > 0) {
        hide($('#no-countries-data'));
        const sortedCountries = Object.entries(analytics.clicksByCountry)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 10);
        countriesChart = new Chart(countriesCtx, {
          type: 'bar',
          data: {
            labels: sortedCountries.map(([country]) => country),
            datasets: [{
              label: 'Clicks',
              data: sortedCountries.map(([, count]) => count),
              backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim(),
              borderRadius: 4,
            }],
          },
          options: getChartOptions('Clicks by Country', 'y'),
        });
      } else {
        show($('#no-countries-data'));
      }

      // Devices chart (doughnut)
      const devicesCtx = $('#devices-chart');
      const devicesLegend = $('#devices-legend');
      if (devicesCtx && Object.keys(analytics.clicksByDevice).length > 0) {
        const deviceColors = {
          desktop: '#3b82f6',
          mobile: '#10b981',
          tablet: '#f59e0b',
          unknown: '#64748b',
        };
        const deviceLabels = {
          desktop: 'Desktop',
          mobile: 'Mobile',
          tablet: 'Tablet',
          unknown: 'Unknown',
        };
        const deviceData = Object.entries(analytics.clicksByDevice);
        devicesChart = new Chart(devicesCtx, {
          type: 'doughnut',
          data: {
            labels: deviceData.map(([device]) => deviceLabels[device] || device),
            datasets: [{
              data: deviceData.map(([, count]) => count),
              backgroundColor: deviceData.map(([device]) => deviceColors[device] || '#64748b'),
              borderWidth: 0,
              cutout: '65%',
            }],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw} (${((ctx.raw / ctx.chart.data.datasets[0].data.reduce((a, b) => a + b, 0)) * 100).toFixed(1)}%)` } },
            },
          },
        });
        // Render custom legend
        devicesLegend.innerHTML = deviceData.map(([device, count]) => `
          <div class="legend-item">
            <span class="legend-color" style="background: ${deviceColors[device] || '#64748b'}"></span>
            <span>${deviceLabels[device] || device}: ${count} (${((count / deviceData.reduce((a, [, c]) => a + c, 0)) * 100).toFixed(1)}%)</span>
          </div>
        `).join('');
      }

      // Browsers chart
      const browsersCtx = $('#browsers-chart');
      if (browsersCtx && Object.keys(analytics.clicksByBrowser).length > 0) {
        const sortedBrowsers = Object.entries(analytics.clicksByBrowser)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 8);
        browsersChart = new Chart(browsersCtx, {
          type: 'bar',
          data: {
            labels: sortedBrowsers.map(([browser]) => browser),
            datasets: [{
              label: 'Clicks',
              data: sortedBrowsers.map(([, count]) => count),
              backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--color-secondary').trim(),
              borderRadius: 4,
            }],
          },
          options: getChartOptions('Clicks by Browser', 'y'),
        });
      }

      // Referrers chart
      const referrersCtx = $('#referrers-chart');
      if (referrersCtx && Object.keys(analytics.clicksByReferrer).length > 0) {
        const sortedReferrers = Object.entries(analytics.clicksByReferrer)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 8);
        referrersChart = new Chart(referrersCtx, {
          type: 'bar',
          data: {
            labels: sortedReferrers.map(([ref]) => truncate(ref, 20)),
            datasets: [{
              label: 'Clicks',
              data: sortedReferrers.map(([, count]) => count),
              backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--color-success').trim(),
              borderRadius: 4,
            }],
          },
          options: getChartOptions('Clicks by Referrer', 'y'),
        });
      }

      // OS chart
      const osCtx = $('#os-chart');
      if (osCtx && analytics.recentClicks.length > 0) {
        const osCounts = {};
        analytics.recentClicks.forEach(click => {
          osCounts[click.os] = (osCounts[click.os] || 0) + 1;
        });
        const sortedOS = Object.entries(osCounts)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 8);
        osChart = new Chart(osCtx, {
          type: 'bar',
          data: {
            labels: sortedOS.map(([os]) => os),
            datasets: [{
              label: 'Clicks',
              data: sortedOS.map(([, count]) => count),
              backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--color-warning').trim(),
              borderRadius: 4,
            }],
          },
          options: getChartOptions('Clicks by OS', 'y'),
        });
      }
    }

    function getChartOptions(title, axis = 'y') {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const gridColor = isDark ? 'rgba(148, 163, 184, 0.1)' : 'rgba(0, 0, 0, 0.05)';
      const textColor = isDark ? '#94a3b8' : '#64748b';

      return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          title: { display: false },
        },
        scales: {
          [axis]: {
            beginAtZero: true,
            grid: { color: gridColor },
            ticks: { color: textColor, font: { size: 11 } },
          },
          x: {
            grid: { display: false },
            ticks: { color: textColor, font: { size: 11 }, maxRotation: 45, minRotation: 0 },
          },
        },
        interaction: { intersect: false, mode: 'index' },
      };
    }

    function renderRecentClicks(clicks) {
      if (!recentClicksBody) return;

      recentClicksBody.innerHTML = clicks.slice(0, 50).map(click => `
        <tr>
          <td>${formatRelativeTime(click.timestamp)}</td>
          <td>${click.country}</td>
          <td>${click.device}</td>
          <td>${click.browser}</td>
          <td>${click.os}</td>
          <td>${truncate(click.referrer || 'Direct', 30)}</td>
        </tr>
      `).join('') || '<tr><td colspan="6" class="text-center text-muted">No clicks yet</td></tr>';
    }

    loadStats();
  }

  // ========================================
  // Global Initialization
  // ========================================
  document.addEventListener('DOMContentLoaded', () => {
    // Initialize page-specific functionality
    if (document.body.classList.contains('page-index') || $('#shorten-form')) {
      initIndexPage();
    }
    if (document.body.classList.contains('page-dashboard') || $('#links-table-body')) {
      initDashboardPage();
    }
    if (document.body.classList.contains('page-stats') || $('#stats-content')) {
      // Load Chart.js dynamically
      if (typeof Chart === 'undefined') {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
        script.onload = initStatsPage;
        document.head.appendChild(script);
      } else {
        initStatsPage();
      }
    }

    // Add page classes for easier targeting
    const path = window.location.pathname;
    if (path === '/' || path === '/index.html') document.body.classList.add('page-index');
    else if (path === '/dashboard') document.body.classList.add('page-dashboard');
    else if (path.startsWith('/stats/')) document.body.classList.add('page-stats');
  });
})();