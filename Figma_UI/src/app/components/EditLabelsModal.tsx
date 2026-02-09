import { X, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { Evidence } from './mockData';

interface EditLabelsModalProps {
  evidence: Evidence;
  onClose: () => void;
  onSave: (evidence: Evidence) => void;
}

export function EditLabelsModal({ evidence, onClose, onSave }: EditLabelsModalProps) {
  const [sentiment, setSentiment] = useState(evidence.sentiment);
  const [aspectTags, setAspectTags] = useState<string[]>(evidence.aspect_tags);
  const [userType, setUserType] = useState(evidence.user_type);
  const [usageStatus, setUsageStatus] = useState(evidence.usage_status);
  const [credibilityScore, setCredibilityScore] = useState(evidence.credibility_score);

  const allAspects = [
    'pricing',
    'support',
    'features',
    'onboarding',
    'reliability',
    'reporting',
    'integrations',
    'performance',
    'security',
    'UX',
    'other',
  ];

  const toggleAspect = (aspect: string) => {
    if (aspectTags.includes(aspect)) {
      setAspectTags(aspectTags.filter((a) => a !== aspect));
    } else {
      setAspectTags([...aspectTags, aspect]);
    }
  };

  const handleSave = () => {
    onSave({
      ...evidence,
      sentiment: sentiment as Evidence['sentiment'],
      aspect_tags: aspectTags,
      user_type: userType,
      usage_status: usageStatus,
      credibility_score: credibilityScore,
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Edit Evidence Labels</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {/* Evidence Snippet */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="text-sm text-gray-600 mb-2">Evidence Snippet:</div>
            <p className="text-sm text-gray-900 mb-3">{evidence.snippet}</p>
            <a
              href={evidence.permalink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700"
            >
              View on Reddit
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Sentiment */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">Sentiment</label>
            <div className="flex flex-wrap gap-2">
              {['positive', 'neutral', 'negative', 'mixed'].map((s) => (
                <button
                  key={s}
                  onClick={() => setSentiment(s as Evidence['sentiment'])}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    sentiment === s
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Aspect Tags */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">Aspect Tags</label>
            <div className="flex flex-wrap gap-2">
              {allAspects.map((aspect) => (
                <button
                  key={aspect}
                  onClick={() => toggleAspect(aspect)}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    aspectTags.includes(aspect)
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {aspect}
                </button>
              ))}
            </div>
          </div>

          {/* User Type */}
          <div className="mb-6">
            <label htmlFor="user-type" className="block text-sm font-medium text-gray-700 mb-2">
              User Type
            </label>
            <select
              id="user-type"
              value={userType}
              onChange={(e) => setUserType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="current_customer">Current Customer</option>
              <option value="former_customer">Former Customer</option>
              <option value="evaluating">Evaluating</option>
              <option value="competitor_user">Competitor User</option>
              <option value="industry_peer">Industry Peer</option>
              <option value="employee">Employee</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>

          {/* Usage Status */}
          <div className="mb-6">
            <label htmlFor="usage-status" className="block text-sm font-medium text-gray-700 mb-2">
              Usage Status
            </label>
            <select
              id="usage-status"
              value={usageStatus}
              onChange={(e) => setUsageStatus(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="using_now">Using Now</option>
              <option value="used_before">Used Before</option>
              <option value="trialing">Trialing</option>
              <option value="considering">Considering</option>
              <option value="not_using">Not Using</option>
              <option value="unclear">Unclear</option>
            </select>
          </div>

          {/* Credibility Score */}
          <div className="mb-6">
            <label htmlFor="credibility" className="block text-sm font-medium text-gray-700 mb-2">
              Credibility Score: {credibilityScore.toFixed(2)}
            </label>
            <input
              id="credibility"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={credibilityScore}
              onChange={(e) => setCredibilityScore(parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-gray-600 mt-1">
              <span>Low (0.00)</span>
              <span>High (1.00)</span>
            </div>
          </div>

          {/* Note */}
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-900">
              <strong>Note:</strong> Corrections will apply to future summaries and help improve the model's accuracy.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-md transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 rounded-md transition-colors"
          >
            Save Correction
          </button>
        </div>
      </div>
    </div>
  );
}
