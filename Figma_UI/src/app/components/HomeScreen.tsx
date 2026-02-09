import { useState } from 'react';
import { Search, Filter, Shield, Link2 } from 'lucide-react';

interface HomeScreenProps {
  onNavigate: (screen: string) => void;
}

export function HomeScreen({ onNavigate }: HomeScreenProps) {
  const [productName, setProductName] = useState('');
  const [competitors, setCompetitors] = useState<string[]>([]);
  const [competitorInput, setCompetitorInput] = useState('');
  const [timeRange, setTimeRange] = useState('30d');
  const [subreddits, setSubreddits] = useState('all');

  const handleAddCompetitor = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && competitorInput.trim()) {
      setCompetitors([...competitors, competitorInput.trim()]);
      setCompetitorInput('');
    }
  };

  const handleRemoveCompetitor = (index: number) => {
    setCompetitors(competitors.filter((_, i) => i !== index));
  };

  const handleBuildEvidence = () => {
    onNavigate('explore');
  };

  const handleTryDemo = () => {
    onNavigate('explore');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-8 py-6">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-2xl font-semibold text-gray-900">Reddit Insight Dashboard</h1>
          <p className="text-sm text-gray-600 mt-1">Evidence-first Reddit insights for product iteration</p>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-8 py-12">
        <div className="max-w-3xl mx-auto">
          {/* Main Card */}
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-8 mb-12">
            <h2 className="text-lg font-semibold text-gray-900 mb-6">Get Started</h2>
            
            <div className="space-y-6">
              {/* Product Name */}
              <div>
                <label htmlFor="product-name" className="block text-sm font-medium text-gray-700 mb-2">
                  Product Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="product-name"
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="e.g., Mixpanel, Amplitude, PostHog"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* Competitor Names */}
              <div>
                <label htmlFor="competitors" className="block text-sm font-medium text-gray-700 mb-2">
                  Competitor Names <span className="text-gray-500">(optional)</span>
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {competitors.map((comp, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm"
                    >
                      {comp}
                      <button
                        onClick={() => handleRemoveCompetitor(index)}
                        className="hover:text-gray-900"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <input
                  id="competitors"
                  type="text"
                  value={competitorInput}
                  onChange={(e) => setCompetitorInput(e.target.value)}
                  onKeyDown={handleAddCompetitor}
                  placeholder="Type a name and press Enter"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* Time Range */}
              <div>
                <label htmlFor="time-range" className="block text-sm font-medium text-gray-700 mb-2">
                  Time Range
                </label>
                <div className="flex gap-2">
                  {['24h', '7d', '30d'].map((range) => (
                    <button
                      key={range}
                      onClick={() => setTimeRange(range)}
                      className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                        timeRange === range
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {range}
                    </button>
                  ))}
                </div>
              </div>

              {/* Subreddits */}
              <div>
                <label htmlFor="subreddits" className="block text-sm font-medium text-gray-700 mb-2">
                  Subreddits
                </label>
                <input
                  id="subreddits"
                  type="text"
                  value={subreddits}
                  onChange={(e) => setSubreddits(e.target.value)}
                  placeholder="all"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4">
                <button
                  onClick={handleBuildEvidence}
                  disabled={!productName}
                  className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                >
                  Build/Update Evidence
                </button>
                <button
                  onClick={handleTryDemo}
                  className="px-6 py-3 bg-white text-gray-700 rounded-md font-medium border border-gray-300 hover:bg-gray-50 transition-colors"
                >
                  Try Demo
                </button>
              </div>
            </div>
          </div>

          {/* Feature Highlights */}
          <div className="grid grid-cols-3 gap-6">
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <Filter className="w-5 h-5 text-blue-600" />
              </div>
              <h3 className="font-medium text-gray-900 mb-2">Advanced Filtering</h3>
              <p className="text-sm text-gray-600">Filter by sentiment, aspect, and user group</p>
            </div>

            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <Shield className="w-5 h-5 text-blue-600" />
              </div>
              <h3 className="font-medium text-gray-900 mb-2">Trust Lens</h3>
              <p className="text-sm text-gray-600">Filter manipulation and spam with confidence</p>
            </div>

            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <Link2 className="w-5 h-5 text-blue-600" />
              </div>
              <h3 className="font-medium text-gray-900 mb-2">Clickable Evidence</h3>
              <p className="text-sm text-gray-600">Every insight has clickable evidence links</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
