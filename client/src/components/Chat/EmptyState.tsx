import { MessageSquareText } from 'lucide-react';

export function EmptyState() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center select-none">
      <div className="flex flex-col items-center text-center px-8 max-w-sm">
        <div className="flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-indigo-500/8 to-purple-600/8 border border-white/[0.06] mb-6 animate-float">
          <MessageSquareText size={36} className="text-indigo-400/40" />
        </div>
        <h2 className="text-xl font-bold text-gray-100 mb-2 tracking-tight">Start a conversation</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          Type a message or upload a file. I can help with questions, analysis, and more.
        </p>
        <div className="flex flex-wrap justify-center gap-2 mt-6">
          {['Ask anything', 'Analyze a file', 'Write code', 'Explain'].map(h => (
            <span key={h} className="px-3 py-1.5 rounded-full text-[11px] text-gray-500 bg-white/[0.04] border border-white/[0.06]">
              {h}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
