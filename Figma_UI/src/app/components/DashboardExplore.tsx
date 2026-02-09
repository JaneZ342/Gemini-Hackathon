import { useState } from 'react';
import { ChevronDown, X, Copy, ExternalLink, ChevronRight, Edit, Pin, Eye } from 'lucide-react';
import { BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { mockEvidence, mockSummary, aspectInsights, Evidence } from './mockData';
import { EditLabelsModal } from './EditLabelsModal';
import { CompareTrustLensModal } from './CompareTrustLensModal';

interface DashboardExploreProps {
  onNavigate: (screen: string) => void;
}

const SENTIMENT_COLORS = {
  positive: '#10B981',
  negative: '#EF4444',
  neutral: '#6B7280',
  mixed: '#F59E0B',
};

export function DashboardExplore({ onNavigate }: DashboardExploreProps) {
  const [mode, setMode] = useState<'product' | 'competitor' | 'market'>('product');
  const [timeRange, setTimeRange] = useState('30d');
  
  // Filter state
  const [sentimentFilter, setSentimentFilter] = useState<string>('any');
  const [aspectFilter, setAspectFilter] = useState<string>('any');
  const [userTypeFilter, setUserTypeFilter] = useState<string>('any');
  const [usageStatusFilter, setUsageStatusFilter] = useState<string>('any');
  const [minConfidence, setMinConfidence] = useState(0.5);
  const [trustStrictness, setTrustStrictness] = useState<'lenient' | 'balanced' | 'strict'>('balanced');
  const [minCredibility, setMinCredibility] = useState(0.7);
  const [maxManipulationRisk, setMaxManipulationRisk] = useState<'low' | 'medium' | 'high'>('medium');
  
  // UI state
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [editingEvidence, setEditingEvidence] = useState<Evidence | null>(null);
  const [showCompareLens, setShowCompareLens] = useState(false);
  const [activeFiltersCount, setActiveFiltersCount] = useState(0);

  // Filter evidence based on current filters
  const filteredEvidence = mockEvidence.filter((item) => {
    if (sentimentFilter !== 'any' && item.sentiment !== sentimentFilter) return false;
    if (aspectFilter !== 'any' && !item.aspect_tags.includes(aspectFilter)) return false;
    if (userTypeFilter !== 'any' && item.user_type !== userTypeFilter) return false;
    if (usageStatusFilter !== 'any' && item.usage_status !== usageStatusFilter) return false;
    if (item.credibility_score < minCredibility) return false;
    
    // Trust strictness filtering
    if (trustStrictness === 'strict' && item.manipulation_risk !== 'low') return false;
    if (trustStrictness === 'balanced' && item.manipulation_risk === 'high') return false;
    
    return true;
  });

  // Calculate stats
  const totalEvidence = filteredEvidence.length;
  const negativeCount = filteredEvidence.filter((e) => e.sentiment === 'negative').length;
  const highCredibilityCount = filteredEvidence.filter((e) => e.credibility_score >= 0.85).length;
  const highRiskCount = filteredEvidence.filter((e) => e.manipulation_risk === 'high').length;

  const sentimentData = [
    { name: 'Positive', value: filteredEvidence.filter((e) => e.sentiment === 'positive').length, color: SENTIMENT_COLORS.positive },
    { name: 'Negative', value: filteredEvidence.filter((e) => e.sentiment === 'negative').length, color: SENTIMENT_COLORS.negative },
    { name: 'Neutral', value: filteredEvidence.filter((e) => e.sentiment === 'neutral').length, color: SENTIMENT_COLORS.neutral },
    { name: 'Mixed', value: filteredEvidence.filter((e) => e.sentiment === 'mixed').length, color: SENTIMENT_COLORS.mixed },
  ];

  const aspectData = [
    { name: 'Pricing', value: filteredEvidence.filter((e) => e.aspect_tags.includes('pricing')).length },
    { name: 'Features', value: filteredEvidence.filter((e) => e.aspect_tags.includes('features')).length },
    { name: 'Support', value: filteredEvidence.filter((e) => e.aspect_tags.includes('support')).length },
    { name: 'UX', value: filteredEvidence.filter((e) => e.aspect_tags.includes('UX')).length },
    { name: 'Other', value: filteredEvidence.filter((e) => e.aspect_tags.includes('other')).length },
  ];

  const resetFilters = () => {
    setSentimentFilter('any');
    setAspectFilter('any');
    setUserTypeFilter('any');
    setUsageStatusFilter('any');
    setMinConfidence(0.5);
    setTrustStrictness('balanced');
    setMinCredibility(0.7);
    setMaxManipulationRisk('medium');
  };

  const toggleRowExpansion = (id: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedRows(newExpanded);
  };

  const getSentimentBadgeColor = (sentiment: string) => {
    switch (sentiment) {
      case 'positive': return 'bg-green-100 text-green-800';
      case 'negative': return 'bg-red-100 text-red-800';
      case 'neutral': return 'bg-gray-100 text-gray-800';
      case 'mixed': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getRiskBadgeColor = (risk: string) => {
    switch (risk) {
      case 'low': return 'bg-green-100 text-green-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'high': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Bar */}
      <header className="bg-white border-b border-gray-200 px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-6">
            <h1 className="text-lg font-semibold text-gray-900">Amplitude Analytics</h1>
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="24h">Last 24 hours</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>
          </div>

          {/* Mode Tabs */}
          <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => setMode('product')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                mode === 'product' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Product Reviews
            </button>
            <button
              onClick={() => setMode('competitor')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                mode === 'competitor' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Competitor Comparison
            </button>
            <button
              onClick={() => setMode('market')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                mode === 'market' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Market Discussion
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigate('setup')}
              className="px-4 py-1.5 bg-white text-gray-700 rounded-md text-sm font-medium border border-gray-300 hover:bg-gray-50"
            >
              Build/Update Evidence
            </button>
            <button className="px-4 py-1.5 bg-white text-gray-700 rounded-md text-sm font-medium border border-gray-300 hover:bg-gray-50">
              Try Demo
            </button>
            <button className="px-4 py-1.5 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700">
              Share
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Left Sidebar - Filters */}
        <aside className="w-80 bg-white border-r border-gray-200 p-6 overflow-y-auto h-[calc(100vh-57px)]">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Filters</h2>

          {/* Sentiment */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">Sentiment</label>
            <div className="flex flex-wrap gap-2">
              {['any', 'positive', 'neutral', 'negative', 'mixed'].map((sentiment) => (
                <button
                  key={sentiment}
                  onClick={() => setSentimentFilter(sentiment)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    sentimentFilter === sentiment
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {sentiment.charAt(0).toUpperCase() + sentiment.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Aspect */}
          <div className="mb-6">
            <label htmlFor="aspect" className="block text-sm font-medium text-gray-700 mb-2">
              Aspect
            </label>
            <select
              id="aspect"
              value={aspectFilter}
              onChange={(e) => setAspectFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="any">Any</option>
              <option value="pricing">Pricing</option>
              <option value="support">Support</option>
              <option value="features">Features</option>
              <option value="onboarding">Onboarding</option>
              <option value="reliability">Reliability</option>
              <option value="reporting">Reporting</option>
              <option value="integrations">Integrations</option>
              <option value="performance">Performance</option>
              <option value="security">Security</option>
              <option value="UX">UX</option>
              <option value="other">Other</option>
            </select>
          </div>

          {/* User Group */}
          <div className="mb-6">
            <h3 className="text-sm font-medium text-gray-700 mb-3">User Group</h3>
            
            <label htmlFor="user-type" className="block text-xs text-gray-600 mb-1">
              User Type
            </label>
            <select
              id="user-type"
              value={userTypeFilter}
              onChange={(e) => setUserTypeFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="any">Any</option>
              <option value="current_customer">Current Customer</option>
              <option value="former_customer">Former Customer</option>
              <option value="evaluating">Evaluating</option>
              <option value="competitor_user">Competitor User</option>
              <option value="industry_peer">Industry Peer</option>
              <option value="employee">Employee</option>
              <option value="unknown">Unknown</option>
            </select>

            <label htmlFor="usage-status" className="block text-xs text-gray-600 mb-1">
              Usage Status
            </label>
            <select
              id="usage-status"
              value={usageStatusFilter}
              onChange={(e) => setUsageStatusFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="any">Any</option>
              <option value="using_now">Using Now</option>
              <option value="used_before">Used Before</option>
              <option value="trialing">Trialing</option>
              <option value="considering">Considering</option>
              <option value="not_using">Not Using</option>
              <option value="unclear">Unclear</option>
            </select>
          </div>

          {/* Trust Lens */}
          <div className="mb-6">
            <h3 className="text-sm font-medium text-gray-700 mb-3">Trust Lens</h3>
            
            <label className="block text-xs text-gray-600 mb-2">Strictness</label>
            <div className="flex gap-1 bg-gray-100 p-1 rounded-lg mb-3">
              {(['lenient', 'balanced', 'strict'] as const).map((level) => (
                <button
                  key={level}
                  onClick={() => setTrustStrictness(level)}
                  className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    trustStrictness === level
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {level.charAt(0).toUpperCase() + level.slice(1)}
                </button>
              ))}
            </div>

            <label htmlFor="min-credibility" className="block text-xs text-gray-600 mb-1">
              Min Credibility: {minCredibility.toFixed(2)}
            </label>
            <input
              id="min-credibility"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={minCredibility}
              onChange={(e) => setMinCredibility(parseFloat(e.target.value))}
              className="w-full mb-3"
            />

            <button
              onClick={() => setShowCompareLens(true)}
              className="text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              Compare Trust Lens →
            </button>
          </div>

          <button className="w-full px-4 py-2.5 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 mb-3">
            Generate Summary
          </button>
          
          <button
            onClick={resetFilters}
            className="w-full text-sm text-gray-600 hover:text-gray-900 font-medium"
          >
            Reset all filters
          </button>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-6 overflow-y-auto h-[calc(100vh-57px)]">
          {/* Active Filters Bar */}
          {(sentimentFilter !== 'any' || aspectFilter !== 'any' || userTypeFilter !== 'any') && (
            <div className="bg-white rounded-lg border border-gray-200 p-3 mb-6">
              <div className="flex items-center justify-between">
                <div className="flex flex-wrap gap-2">
                  <span className="text-sm text-gray-600">Active filters:</span>
                  {sentimentFilter !== 'any' && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs font-medium">
                      Sentiment: {sentimentFilter}
                      <button onClick={() => setSentimentFilter('any')} className="hover:text-blue-900">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {aspectFilter !== 'any' && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs font-medium">
                      Aspect: {aspectFilter}
                      <button onClick={() => setAspectFilter('any')} className="hover:text-blue-900">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {userTypeFilter !== 'any' && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs font-medium">
                      User: {userTypeFilter.replace('_', ' ')}
                      <button onClick={() => setUserTypeFilter('any')} className="hover:text-blue-900">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                </div>
                <button onClick={resetFilters} className="text-sm text-gray-600 hover:text-gray-900">
                  Reset
                </button>
              </div>
            </div>
          )}

          {/* Facet Summary Cards */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <div className="text-sm text-gray-600 mb-1">Total Evidence</div>
              <div className="text-2xl font-semibold text-gray-900">{totalEvidence}</div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <div className="text-sm text-gray-600 mb-1">Negative Count</div>
              <div className="text-2xl font-semibold text-red-600">{negativeCount}</div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <div className="text-sm text-gray-600 mb-1">High Credibility</div>
              <div className="text-2xl font-semibold text-green-600">
                {totalEvidence > 0 ? Math.round((highCredibilityCount / totalEvidence) * 100) : 0}%
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <div className="text-sm text-gray-600 mb-1">High Risk</div>
              <div className="text-2xl font-semibold text-orange-600">
                {totalEvidence > 0 ? Math.round((highRiskCount / totalEvidence) * 100) : 0}%
              </div>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Sentiment Distribution</h3>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={sentimentData}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    dataKey="value"
                    label={(entry) => `${entry.name}: ${entry.value}`}
                  >
                    {sentimentData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Aspect Distribution</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={aspectData}>
                  <Bar dataKey="value" fill="#2563EB" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Executive Summary */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-900">Executive Summary</h3>
              <button className="flex items-center gap-1 px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 border border-gray-300 rounded-md">
                <Copy className="w-4 h-4" />
                Copy summary
              </button>
            </div>
            <p className="text-sm text-gray-700 leading-relaxed">
              {trustStrictness === 'strict' ? mockSummary.strict : mockSummary.lenient}
            </p>
          </div>

          {/* Aspect Cards Grid */}
          <h3 className="text-sm font-semibold text-gray-900 mb-4">Aspect Insights</h3>
          <div className="grid grid-cols-2 gap-4 mb-6">
            {Object.entries(aspectInsights).map(([aspect, data]) => (
              <div key={aspect} className="bg-white rounded-lg border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-semibold text-gray-900 capitalize">{aspect}</h4>
                  <div className="flex gap-2">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${getSentimentBadgeColor(data.sentiment)}`}>
                      {data.sentiment}
                    </span>
                    <span className="px-2 py-1 bg-purple-100 text-purple-800 rounded text-xs font-medium">
                      {data.actionability} priority
                    </span>
                  </div>
                </div>
                
                <ul className="space-y-2 mb-4">
                  {data.insights.slice(0, 3).map((insight, idx) => (
                    <li key={idx} className="text-sm text-gray-700 flex gap-2">
                      <span className="text-gray-400">•</span>
                      <span>{insight}</span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-2 pt-4 border-t border-gray-200">
                  {data.evidence.map((ev, idx) => (
                    <div key={idx} className="flex gap-2 text-sm">
                      <span className="text-gray-400">"</span>
                      <div className="flex-1">
                        <span className="text-gray-600 italic">{ev.quote}</span>
                        <button className="ml-2 text-blue-600 hover:text-blue-700">
                          <ExternalLink className="w-3 h-3 inline" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Evidence Table */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-sm font-semibold text-gray-900">Evidence Table</h3>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-600">Date</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-600">Subreddit</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-600">Snippet</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-600">Sentiment</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-600">Aspects</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-600">User Type</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-600">Credibility</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-600">Risk</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredEvidence.flatMap((evidence) => {
                    const rows = [
                      <tr key={`${evidence.id}-main`} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                          {new Date(evidence.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-gray-700">{evidence.subreddit}</td>
                        <td className="px-4 py-3 text-gray-700 max-w-xs truncate">{evidence.snippet}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${getSentimentBadgeColor(evidence.sentiment)}`}>
                            {evidence.sentiment}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {evidence.aspect_tags.map((tag, idx) => (
                              <span key={idx} className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs">
                                {tag}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-700 text-xs">{evidence.user_type.replace('_', ' ')}</td>
                        <td className="px-4 py-3 text-gray-700">{evidence.credibility_score.toFixed(2)}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${getRiskBadgeColor(evidence.manipulation_risk)}`}>
                            {evidence.manipulation_risk}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1">
                            <button
                              onClick={() => toggleRowExpansion(evidence.id)}
                              className="p-1 hover:bg-gray-200 rounded"
                              title="Expand"
                            >
                              <ChevronRight className={`w-4 h-4 text-gray-600 transition-transform ${expandedRows.has(evidence.id) ? 'rotate-90' : ''}`} />
                            </button>
                            <button className="p-1 hover:bg-gray-200 rounded" title="Pin">
                              <Pin className="w-4 h-4 text-gray-600" />
                            </button>
                            <button
                              onClick={() => setEditingEvidence(evidence)}
                              className="p-1 hover:bg-gray-200 rounded"
                              title="Edit labels"
                            >
                              <Edit className="w-4 h-4 text-gray-600" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ];

                    if (expandedRows.has(evidence.id)) {
                      rows.push(
                        <tr key={`${evidence.id}-expanded`}>
                          <td colSpan={9} className="px-4 py-4 bg-gray-50">
                            <div className="space-y-2">
                              <div>
                                <span className="text-xs font-medium text-gray-600">Full Text:</span>
                                <p className="text-sm text-gray-700 mt-1">{evidence.full_text}</p>
                              </div>
                              <div>
                                <span className="text-xs font-medium text-gray-600">Permalink:</span>
                                <a
                                  href={evidence.permalink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-sm text-blue-600 hover:text-blue-700 ml-2"
                                >
                                  {evidence.permalink} <ExternalLink className="w-3 h-3 inline" />
                                </a>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    return rows;
                  })}
                </tbody>
              </table>
            </div>

            {filteredEvidence.length === 0 && (
              <div className="px-6 py-12 text-center">
                <p className="text-gray-600">No evidence found matching your filters.</p>
                <button
                  onClick={resetFilters}
                  className="mt-4 text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                  Reset filters
                </button>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Modals */}
      {editingEvidence && (
        <EditLabelsModal
          evidence={editingEvidence}
          onClose={() => setEditingEvidence(null)}
          onSave={(updatedEvidence) => {
            console.log('Saved:', updatedEvidence);
            setEditingEvidence(null);
          }}
        />
      )}

      {showCompareLens && (
        <CompareTrustLensModal
          onClose={() => setShowCompareLens(false)}
        />
      )}
    </div>
  );
}