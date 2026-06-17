import { useState } from 'react';
import { usePlan } from './hooks/usePlan.js';
import { ChatInput } from './components/ChatInput.js';
import { AgentActivity } from './components/AgentActivity.js';
import { AnswerCard } from './components/AnswerCard.js';
import { HistoryPanel } from './components/HistoryPanel.js';

export default function App() {
  const { status, result, error, live, submit } = usePlan();
  const [historyKey, setHistoryKey] = useState(0);

  const handleSubmit = async (message: string) => {
    await submit(message);
    setHistoryKey((k) => k + 1); // refresh audit log after each request
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-slate-800">
          🧭 Trip Planner <span className="text-brand-600">Multi-Agent Assistant</span>
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Describe a trip in plain language. An orchestrator routes it to Destination, Itinerary, and
          Budget agents, then synthesises one answer — and shows its work.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <main className="space-y-6">
          <ChatInput onSubmit={handleSubmit} disabled={status === 'loading'} />

          {status === 'loading' && <AgentActivity live={live} />}

          {status === 'error' && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {status === 'done' && result && <AnswerCard result={result} />}

          {status === 'idle' && (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white/50 p-8 text-center text-sm text-slate-400">
              Your synthesised trip plan will appear here.
            </div>
          )}
        </main>

        <HistoryPanel refreshKey={historyKey} />
      </div>
    </div>
  );
}
