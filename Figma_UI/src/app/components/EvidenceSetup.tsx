import { CheckCircle, AlertCircle, RefreshCw, ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';

interface EvidenceSetupProps {
  onNavigate: (screen: string) => void;
}

export function EvidenceSetup({ onNavigate }: EvidenceSetupProps) {
  const [showDataSources, setShowDataSources] = useState(false);
  const [showLogs, setShowLogs] = useState(false);

  const statusData = {
    lastUpdated: '2026-02-07 09:34:12 UTC',
    ingestedDocs: 1247,
    newDocs: 43,
    commentEnriched: 1189,
    embeddedChunks: 3421,
    labeledItems: 892,
  };

  const dataSources = [
    { type: 'Subreddit', name: 'r/analytics', status: 'active' },
    { type: 'Subreddit', name: 'r/SaaS', status: 'active' },
    { type: 'Subreddit', name: 'r/ProductManagement', status: 'active' },
    { type: 'Subreddit', name: 'r/startups', status: 'active' },
    { type: 'Subreddit', name: 'r/webdev', status: 'active' },
  ];

  const logs = [
    { timestamp: '2026-02-07 09:34:12', level: 'info', message: 'Evidence update completed successfully' },
    { timestamp: '2026-02-07 09:33:45', level: 'info', message: 'Embedded 43 new chunks' },
    { timestamp: '2026-02-07 09:32:18', level: 'info', message: 'Enriched 43 comments with metadata' },
    { timestamp: '2026-02-07 09:30:52', level: 'info', message: 'Ingested 43 new documents from Reddit API' },
    { timestamp: '2026-02-07 09:30:10', level: 'info', message: 'Started evidence update job' },
    { timestamp: '2026-02-06 21:15:33', level: 'warn', message: 'Rate limit approaching for r/analytics' },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Bar */}
      <header className="bg-white border-b border-gray-200 px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-6">
            <h1 className="text-lg font-semibold text-gray-900">Amplitude Analytics</h1>
            <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
              <button
                onClick={() => onNavigate('explore')}
                className="px-4 py-1.5 rounded-md text-sm font-medium text-gray-600 hover:text-gray-900"
              >
                Explore
              </button>
              <button className="px-4 py-1.5 rounded-md text-sm font-medium bg-white text-gray-900 shadow-sm">
                Evidence Setup
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button className="px-4 py-1.5 bg-white text-gray-700 rounded-md text-sm font-medium border border-gray-300 hover:bg-gray-50">
              Try Demo
            </button>
            <button className="px-4 py-1.5 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700">
              Share
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto p-6">
        {/* Status Card */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-gray-900">Evidence Status</h2>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <span>Last updated: {statusData.lastUpdated}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-6">
            <div className="border-l-4 border-blue-600 pl-4">
              <div className="text-sm text-gray-600 mb-1">Ingested Documents</div>
              <div className="text-2xl font-semibold text-gray-900">{statusData.ingestedDocs.toLocaleString()}</div>
              <div className="text-xs text-green-600 mt-1">+{statusData.newDocs} new</div>
            </div>

            <div className="border-l-4 border-purple-600 pl-4">
              <div className="text-sm text-gray-600 mb-1">Comment-Enriched</div>
              <div className="text-2xl font-semibold text-gray-900">{statusData.commentEnriched.toLocaleString()}</div>
              <div className="text-xs text-gray-600 mt-1">
                {Math.round((statusData.commentEnriched / statusData.ingestedDocs) * 100)}% coverage
              </div>
            </div>

            <div className="border-l-4 border-green-600 pl-4">
              <div className="text-sm text-gray-600 mb-1">Embedded Chunks</div>
              <div className="text-2xl font-semibold text-gray-900">{statusData.embeddedChunks.toLocaleString()}</div>
              <div className="text-xs text-gray-600 mt-1">
                {(statusData.embeddedChunks / statusData.ingestedDocs).toFixed(1)} avg/doc
              </div>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-gray-600">Human-Labeled Items</div>
                <div className="text-xl font-semibold text-gray-900 mt-1">
                  {statusData.labeledItems.toLocaleString()}
                  <span className="text-sm font-normal text-gray-600 ml-2">
                    ({Math.round((statusData.labeledItems / statusData.ingestedDocs) * 100)}% of total)
                  </span>
                </div>
              </div>
              <div className="w-64 bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full"
                  style={{ width: `${(statusData.labeledItems / statusData.ingestedDocs) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Data Sources */}
        <div className="bg-white rounded-lg border border-gray-200 mb-6">
          <button
            onClick={() => setShowDataSources(!showDataSources)}
            className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50"
          >
            <h2 className="text-sm font-semibold text-gray-900">Data Sources</h2>
            {showDataSources ? (
              <ChevronDown className="w-5 h-5 text-gray-600" />
            ) : (
              <ChevronRight className="w-5 h-5 text-gray-600" />
            )}
          </button>

          {showDataSources && (
            <div className="px-6 pb-4 border-t border-gray-200">
              <table className="w-full text-sm mt-4">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-2 text-xs font-medium text-gray-600">Type</th>
                    <th className="text-left py-2 text-xs font-medium text-gray-600">Name</th>
                    <th className="text-left py-2 text-xs font-medium text-gray-600">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {dataSources.map((source, idx) => (
                    <tr key={idx}>
                      <td className="py-3 text-gray-700">{source.type}</td>
                      <td className="py-3 text-gray-700">{source.name}</td>
                      <td className="py-3">
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-800 rounded text-xs font-medium">
                          <CheckCircle className="w-3 h-3" />
                          {source.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Action Button */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-gray-900 mb-2">Update Evidence</h3>
              <p className="text-sm text-gray-600">
                Fetch new Reddit posts and comments, enrich with metadata, and update embeddings. This process typically takes 5-10 minutes.
              </p>
            </div>
            <button className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 ml-6">
              <RefreshCw className="w-4 h-4" />
              Build/Update Evidence
            </button>
          </div>
        </div>

        {/* Logs */}
        <div className="bg-white rounded-lg border border-gray-200">
          <button
            onClick={() => setShowLogs(!showLogs)}
            className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50"
          >
            <h2 className="text-sm font-semibold text-gray-900">Ingestion Logs</h2>
            {showLogs ? (
              <ChevronDown className="w-5 h-5 text-gray-600" />
            ) : (
              <ChevronRight className="w-5 h-5 text-gray-600" />
            )}
          </button>

          {showLogs && (
            <div className="px-6 pb-4 border-t border-gray-200">
              <div className="mt-4 space-y-2 max-h-96 overflow-y-auto">
                {logs.map((log, idx) => (
                  <div key={idx} className="flex gap-3 text-sm font-mono">
                    <span className="text-gray-500 text-xs whitespace-nowrap">{log.timestamp}</span>
                    <span
                      className={`text-xs font-semibold ${
                        log.level === 'warn' ? 'text-yellow-600' : 'text-blue-600'
                      }`}
                    >
                      [{log.level.toUpperCase()}]
                    </span>
                    <span className="text-gray-700">{log.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
