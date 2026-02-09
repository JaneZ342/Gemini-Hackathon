import { X, TrendingDown, AlertTriangle, Target } from 'lucide-react';
import { mockSummary, mockEvidence } from './mockData';

interface CompareTrustLensModalProps {
  onClose: () => void;
}

export function CompareTrustLensModal({ onClose }: CompareTrustLensModalProps) {
  // Calculate stats for strict vs lenient
  const strictEvidence = mockEvidence.filter((e) => e.manipulation_risk === 'low' && e.credibility_score >= 0.8);
  const lenientEvidence = mockEvidence.filter((e) => e.manipulation_risk !== 'high' && e.credibility_score >= 0.5);

  const strictNegative = strictEvidence.filter((e) => e.sentiment === 'negative').length;
  const lenientNegative = lenientEvidence.filter((e) => e.sentiment === 'negative').length;

  const strictHighRisk = strictEvidence.filter((e) => e.manipulation_risk === 'high').length;
  const lenientHighRisk = lenientEvidence.filter((e) => e.manipulation_risk === 'high').length;

  const strictTopAspect = 'pricing';
  const lenientTopAspect = 'features';

  const strictQuotes = [
    {
      text: 'Pricing transparency is a major friction point during evaluation. Small teams report significant time investment.',
      aspect: 'pricing',
      sentiment: 'negative',
    },
    {
      text: 'Cohort analysis capabilities significantly outperform competitors with powerful taxonomy system.',
      aspect: 'features',
      sentiment: 'positive',
    },
  ];

  const lenientQuotes = [
    {
      text: 'The UI takes some getting used to but once you understand the taxonomy system, it\'s incredibly powerful.',
      aspect: 'UX',
      sentiment: 'mixed',
    },
    {
      text: 'Best analytics platform hands down! Amazing features and the team is super helpful!',
      aspect: 'other',
      sentiment: 'positive',
    },
  ];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Compare Trust Lens: Strict vs Lenient</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {/* Key Differences */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Key Differences</h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <TrendingDown className="w-5 h-5 text-red-600" />
                  <span className="text-sm font-medium text-gray-900">Negative Count</span>
                </div>
                <div className="flex items-baseline gap-4">
                  <div>
                    <div className="text-xs text-gray-600">Strict</div>
                    <div className="text-2xl font-semibold text-gray-900">{strictNegative}</div>
                  </div>
                  <div className="text-gray-400">vs</div>
                  <div>
                    <div className="text-xs text-gray-600">Lenient</div>
                    <div className="text-2xl font-semibold text-gray-900">{lenientNegative}</div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle className="w-5 h-5 text-orange-600" />
                  <span className="text-sm font-medium text-gray-900">Manipulation Risk Rate</span>
                </div>
                <div className="flex items-baseline gap-4">
                  <div>
                    <div className="text-xs text-gray-600">Strict</div>
                    <div className="text-2xl font-semibold text-gray-900">
                      {strictEvidence.length > 0 ? Math.round((strictHighRisk / strictEvidence.length) * 100) : 0}%
                    </div>
                  </div>
                  <div className="text-gray-400">vs</div>
                  <div>
                    <div className="text-xs text-gray-600">Lenient</div>
                    <div className="text-2xl font-semibold text-gray-900">
                      {lenientEvidence.length > 0 ? Math.round((lenientHighRisk / lenientEvidence.length) * 100) : 0}%
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Target className="w-5 h-5 text-blue-600" />
                  <span className="text-sm font-medium text-gray-900">Top Changing Aspect</span>
                </div>
                <div className="flex items-baseline gap-4">
                  <div>
                    <div className="text-xs text-gray-600">Strict</div>
                    <div className="text-lg font-semibold text-gray-900">{strictTopAspect}</div>
                  </div>
                  <div className="text-gray-400">vs</div>
                  <div>
                    <div className="text-xs text-gray-600">Lenient</div>
                    <div className="text-lg font-semibold text-gray-900">{lenientTopAspect}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Side-by-Side Comparison */}
          <div className="grid grid-cols-2 gap-6">
            {/* Strict */}
            <div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                <h3 className="text-sm font-semibold text-blue-900 mb-1">Strict Mode</h3>
                <p className="text-xs text-blue-800">
                  Only high-credibility evidence (≥0.8) with low manipulation risk
                </p>
              </div>

              <div className="bg-white rounded-lg border border-gray-200 p-4 mb-4">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Executive Summary</h4>
                <p className="text-sm text-gray-700 leading-relaxed">{mockSummary.strict}</p>
              </div>

              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Top Evidence Quotes</h4>
                <div className="space-y-3">
                  {strictQuotes.map((quote, idx) => (
                    <div key={idx} className="border-l-4 border-blue-600 pl-3">
                      <p className="text-sm text-gray-700 italic mb-2">"{quote.text}"</p>
                      <div className="flex gap-2">
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs">
                          {quote.aspect}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-xs ${
                            quote.sentiment === 'positive'
                              ? 'bg-green-100 text-green-800'
                              : quote.sentiment === 'negative'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-yellow-100 text-yellow-800'
                          }`}
                        >
                          {quote.sentiment}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Lenient */}
            <div>
              <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
                <h3 className="text-sm font-semibold text-green-900 mb-1">Lenient Mode</h3>
                <p className="text-xs text-green-800">
                  Broader inclusion (≥0.5 credibility), filters only high manipulation risk
                </p>
              </div>

              <div className="bg-white rounded-lg border border-gray-200 p-4 mb-4">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Executive Summary</h4>
                <p className="text-sm text-gray-700 leading-relaxed">{mockSummary.lenient}</p>
              </div>

              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Top Evidence Quotes</h4>
                <div className="space-y-3">
                  {lenientQuotes.map((quote, idx) => (
                    <div key={idx} className="border-l-4 border-green-600 pl-3">
                      <p className="text-sm text-gray-700 italic mb-2">"{quote.text}"</p>
                      <div className="flex gap-2">
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs">
                          {quote.aspect}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-xs ${
                            quote.sentiment === 'positive'
                              ? 'bg-green-100 text-green-800'
                              : quote.sentiment === 'negative'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-yellow-100 text-yellow-800'
                          }`}
                        >
                          {quote.sentiment}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium bg-gray-200 text-gray-700 hover:bg-gray-300 rounded-md transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
